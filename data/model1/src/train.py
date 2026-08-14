"""
train.py — trains the Model 1 XGBoost Regressor.

Usage:
    python train.py

Pipeline performed here:
  1. Load raw datasets
  2. Validate + clean + merge
  3. Build leakage-safe features
  4. Chronological train/val/test split
  5. Encode categoricals (ordinal encoding fit on TRAIN ONLY)
  6. Compute baselines (Naive, Moving Average, Seasonal Naive) on test set
  7. Train XGBoost with early stopping on the validation set
     (validation is used for model selection/early stopping only — the
     test set is never touched during training or tuning)
  8. Evaluate all models on the test set, print + save comparison table
  9. Fit residual-quantile bounds/confidence on the VALIDATION set
  10. Save the trained model + metadata + config snapshot
"""

from __future__ import annotations

import json
from datetime import datetime, timezone

import numpy as np
import pandas as pd

from baselines import compute_all_baselines
from data_loader import load_raw_datasets
from evaluate import build_comparison_table, compute_residual_quantiles, evaluate_predictions
from feature_engineering import build_feature_table, get_feature_and_target_columns
from preprocessing import run_preprocessing
from splitting import chronological_split
from utils import MODELS_DIR, OUTPUTS_DIR, get_logger, load_config, set_seed

logger = get_logger(__name__)


class OrdinalEncoder:
    """Minimal, dependency-free ordinal encoder fit on TRAIN ONLY.
    Unseen categories at val/test/forecast time map to a reserved
    'unknown' code rather than raising or leaking information."""

    def __init__(self):
        self.maps: dict[str, dict] = {}

    def fit(self, df: pd.DataFrame, columns: list[str]) -> "OrdinalEncoder":
        for c in columns:
            cats = sorted(df[c].astype(str).unique())
            self.maps[c] = {cat: i + 1 for i, cat in enumerate(cats)}  # 0 reserved for unknown
        return self

    def transform(self, df: pd.DataFrame, columns: list[str]) -> pd.DataFrame:
        out = df.copy()
        for c in columns:
            m = self.maps[c]
            out[c] = out[c].astype(str).map(m).fillna(0).astype(int)
        return out

    def to_dict(self) -> dict:
        return self.maps


def main():
    cfg = load_config()
    set_seed(cfg["random_seed"])
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    OUTPUTS_DIR.mkdir(parents=True, exist_ok=True)

    # 1-2. Load + clean + merge
    datasets = load_raw_datasets(cfg)
    merged, removal_summary = run_preprocessing(datasets)
    logger.info(f"Row removals during cleaning: {removal_summary}")

    # 3. Features
    feat_df, drop_report = build_feature_table(
        merged, lags=cfg["features"]["lags"], rolling_windows=cfg["features"]["rolling_windows"]
    )
    logger.info(f"Feature table drop report: {drop_report}")

    numeric_cols, categorical_cols, target_col = get_feature_and_target_columns(
        feat_df, cfg["features"]["categorical_columns"]
    )
    feature_cols = numeric_cols + categorical_cols
    logger.info(f"Using {len(feature_cols)} features: {feature_cols}")

    # 4. Chronological split
    train_df, val_df, test_df, boundaries = chronological_split(
        feat_df, "Week_Start_Date",
        cfg["split"]["train_frac"], cfg["split"]["val_frac"], cfg["split"]["test_frac"],
    )

    # 5. Encode categoricals — fit on TRAIN ONLY
    encoder = OrdinalEncoder().fit(train_df, categorical_cols)
    train_enc = encoder.transform(train_df, categorical_cols)
    val_enc = encoder.transform(val_df, categorical_cols)
    test_enc = encoder.transform(test_df, categorical_cols)

    X_train, y_train = train_enc[feature_cols], train_enc[target_col].astype(float)
    X_val, y_val = val_enc[feature_cols], val_enc[target_col].astype(float)
    X_test, y_test = test_enc[feature_cols], test_enc[target_col].astype(float)

    # 6. Baselines evaluated on the SAME test period
    baseline_preds = compute_all_baselines(
        merged_full_history=merged,
        test_df=test_df,
        moving_average_window=cfg["baselines"]["moving_average_window"],
        seasonal_naive_lag_weeks=cfg["baselines"]["seasonal_naive_lag_weeks"],
    )

    results = {}
    for name, preds in baseline_preds.items():
        results[name] = evaluate_predictions(name, y_test.values, preds)

    # 7. Train XGBoost
    try:
        import xgboost as xgb
    except ImportError as e:
        logger.error(
            "xgboost is not installed in this environment. Install it with "
            "`pip install -r requirements.txt` and re-run train.py. "
            "Baseline results computed above are unaffected."
        )
        _save_partial_outputs(results, boundaries, cfg, feature_cols, drop_report, removal_summary)
        raise

    xgb_params = cfg["xgboost"]
    model = xgb.XGBRegressor(
        n_estimators=xgb_params["n_estimators"],
        max_depth=xgb_params["max_depth"],
        learning_rate=xgb_params["learning_rate"],
        subsample=xgb_params["subsample"],
        colsample_bytree=xgb_params["colsample_bytree"],
        min_child_weight=xgb_params["min_child_weight"],
        reg_alpha=xgb_params["reg_alpha"],
        reg_lambda=xgb_params["reg_lambda"],
        objective=xgb_params["objective"],
        tree_method=xgb_params["tree_method"],
        eval_metric=xgb_params["eval_metric"],
        early_stopping_rounds=xgb_params["early_stopping_rounds"],
        random_state=cfg["random_seed"],
        n_jobs=-1,
    )

    logger.info("Training XGBoost with early stopping on the validation set...")
    model.fit(
        X_train, y_train,
        eval_set=[(X_train, y_train), (X_val, y_val)],
        verbose=False,
    )
    best_iteration = getattr(model, "best_iteration", model.get_params()["n_estimators"])
    logger.info(f"XGBoost training complete. best_iteration={best_iteration}")

    xgb_test_pred = model.predict(X_test)
    xgb_test_pred = np.clip(xgb_test_pred, 0, None)  # demand cannot be negative
    results["XGBoost"] = evaluate_predictions("XGBoost", y_test.values, xgb_test_pred)

    # 8. Comparison table
    comparison = build_comparison_table(results)
    logger.info("\n" + comparison.to_string(index=False))
    comparison.to_csv(OUTPUTS_DIR / "baseline_comparison.csv", index=False)

    winner = comparison.iloc[0]["Model"]
    logger.info(
        f"Best model by test RMSE: {winner}. "
        f"{'XGBoost selected based on actual test performance.' if winner == 'XGBoost' else 'NOTE: XGBoost did NOT beat all baselines on this test set — see baseline_comparison.csv.'}"
    )

    # 9. Residual-based bounds/confidence — fit on VALIDATION only
    xgb_val_pred = np.clip(model.predict(X_val), 0, None)
    volume_ref_val = val_enc["RollingMean_4w"] if "RollingMean_4w" in val_enc.columns else pd.Series(y_val)
    residual_stats = compute_residual_quantiles(
        val_actual=y_val.values,
        val_pred=xgb_val_pred,
        val_volume_ref=volume_ref_val,
        n_buckets=cfg["bounds"]["n_volume_buckets"],
        lower_q=cfg["bounds"]["lower_quantile"],
        upper_q=cfg["bounds"]["upper_quantile"],
    )
    logger.info(f"Residual quantile stats (by volume bucket, from validation set): {residual_stats}")

    # 10. Save model + metadata
    # NOTE: we save the raw Booster (model.get_booster()) rather than
    # calling model.save_model() on the sklearn wrapper directly. Some
    # xgboost/scikit-learn version combinations (e.g. xgboost 2.1.x with
    # scikit-learn >=1.9) raise `TypeError: _estimator_type undefined`
    # when the sklearn wrapper tries to serialize its own metadata. The
    # raw Booster format is the standard, version-portable XGBoost model
    # file and avoids this entirely. All sklearn-level info we still need
    # (feature list, encoder maps, hyperparameters) is already captured
    # in model_metadata.json below.
    model_path = MODELS_DIR / "xgboost_model.json"
    model.get_booster().save_model(str(model_path))
    logger.info(f"Model saved to {model_path}")

    metadata = {
        "model_name": cfg["model"]["name"],
        "model_version": cfg["model"]["version"],
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "feature_columns": feature_cols,
        "numeric_columns": numeric_cols,
        "categorical_columns": categorical_cols,
        "target_column": target_col,
        "encoder_maps": encoder.to_dict(),
        "xgboost_params": xgb_params,
        "best_iteration": int(best_iteration) if best_iteration is not None else None,
        "split_boundaries": boundaries,
        "residual_stats": {str(k): v for k, v in residual_stats.items()},
        "row_removals_during_cleaning": removal_summary,
        "feature_drop_report": drop_report,
        "random_seed": cfg["random_seed"],
    }
    meta_path = MODELS_DIR / "model_metadata.json"
    with open(meta_path, "w") as f:
        json.dump(metadata, f, indent=2, default=str)
    logger.info(f"Model metadata saved to {meta_path}")

    metrics_path = OUTPUTS_DIR / "model_metrics.csv"
    pd.DataFrame([results["XGBoost"]]).to_csv(metrics_path, index=False)
    logger.info(f"XGBoost metrics saved to {metrics_path}")

    return {
        "model": model,
        "encoder": encoder,
        "results": results,
        "comparison": comparison,
        "boundaries": boundaries,
        "feature_cols": feature_cols,
        "categorical_cols": categorical_cols,
        "residual_stats": residual_stats,
        "metadata": metadata,
    }


def _save_partial_outputs(results, boundaries, cfg, feature_cols, drop_report, removal_summary):
    """Called if xgboost is unavailable, so baseline results aren't lost."""
    comparison = build_comparison_table(results)
    comparison.to_csv(OUTPUTS_DIR / "baseline_comparison.csv", index=False)
    with open(OUTPUTS_DIR / "training_status.json", "w") as f:
        json.dump(
            {
                "status": "FAILED",
                "reason": "xgboost not installed",
                "baselines_computed": True,
                "split_boundaries": boundaries,
                "feature_columns": feature_cols,
                "feature_drop_report": drop_report,
                "row_removals_during_cleaning": removal_summary,
            },
            f,
            indent=2,
            default=str,
        )


if __name__ == "__main__":
    main()
