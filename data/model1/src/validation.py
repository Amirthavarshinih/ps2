"""
evaluate.py — evaluation metrics, model comparison, error analysis, and
residual-based prediction bounds / confidence.

METRIC HANDLING OF ZERO-DEMAND ROWS
------------------------------------
Units_Sold has a minimum of 1 in this dataset (see data quality report —
zero-sales weeks were not observed), so classic MAPE division-by-zero does
not actually arise here. The guard is still implemented defensively: any
row with Actual == 0 is excluded from MAPE (and reported separately) since
percentage error is undefined there; sMAPE is used as the primary
percentage metric because it is bounded and symmetric and only excludes
rows where Actual and Predicted are BOTH zero.

PREDICTION BOUNDS (Lower_Bound / Upper_Bound)
----------------------------------------------
XGBoost point predictions have no native interval. Bounds are derived from
the EMPIRICAL DISTRIBUTION OF RESIDUALS (Actual - Predicted) observed on
the held-out VALIDATION set (never the test set), bucketed by demand
volume quartile (low/medium/high/very-high volume SKUs behave
differently). For a new prediction, its volume bucket's stored residual
quantiles (10th / 90th percentile, configurable) are added to the point
forecast:

    Lower_Bound = max(0, Forecast_Units + q10_residual[bucket])
    Upper_Bound = Forecast_Units + q90_residual[bucket]

This is documented, reproducible, and grounded in actually observed model
error — not an arbitrary +/- percentage.

FORECAST CONFIDENCE
--------------------
Forecast_Confidence is defined as:

    1 - (bucket's validation sMAPE, capped at 1.0)

i.e. a transparency score derived directly from how accurate the model
was, historically, for SKU/DC series of similar volume on the validation
set. It is NOT a statistical confidence level (e.g. not a formal
(1-alpha) coverage guarantee) — this limitation is stated explicitly in
the forecast output documentation (README).
"""

from __future__ import annotations

from typing import Dict, Tuple

import numpy as np
import pandas as pd

from utils import get_logger

logger = get_logger(__name__)


def mae(actual: np.ndarray, pred: np.ndarray) -> float:
    mask = ~(np.isnan(actual) | np.isnan(pred))
    return float(np.mean(np.abs(actual[mask] - pred[mask]))) if mask.any() else float("nan")


def rmse(actual: np.ndarray, pred: np.ndarray) -> float:
    mask = ~(np.isnan(actual) | np.isnan(pred))
    return float(np.sqrt(np.mean((actual[mask] - pred[mask]) ** 2))) if mask.any() else float("nan")


def mape(actual: np.ndarray, pred: np.ndarray) -> Tuple[float, int]:
    """Returns (mape, n_excluded_zero_actual)."""
    mask = ~(np.isnan(actual) | np.isnan(pred))
    a, p = actual[mask], pred[mask]
    zero_mask = a == 0
    n_excluded = int(zero_mask.sum())
    a2, p2 = a[~zero_mask], p[~zero_mask]
    if len(a2) == 0:
        return float("nan"), n_excluded
    return float(np.mean(np.abs((a2 - p2) / a2)) * 100), n_excluded


def smape(actual: np.ndarray, pred: np.ndarray) -> float:
    mask = ~(np.isnan(actual) | np.isnan(pred))
    a, p = actual[mask], pred[mask]
    denom = (np.abs(a) + np.abs(p))
    both_zero = denom == 0
    denom_safe = np.where(both_zero, 1.0, denom)
    vals = np.where(both_zero, 0.0, np.abs(a - p) / denom_safe * 2 * 100)
    return float(np.mean(vals)) if len(vals) else float("nan")


def evaluate_predictions(name: str, actual: pd.Series, pred, sample_weight=None) -> Dict[str, object]:
    a = np.asarray(actual, dtype=float)
    p = np.asarray(pred, dtype=float)

    valid_mask = ~np.isnan(p)
    coverage = float(valid_mask.mean()) * 100 if len(p) else 0.0

    mape_val, mape_excl = mape(a, p)
    result = {
        "Model": name,
        "MAE": mae(a, p),
        "RMSE": rmse(a, p),
        "MAPE": mape_val,
        "MAPE_zero_actual_excluded": mape_excl,
        "sMAPE": smape(a, p),
        "prediction_coverage_pct": round(coverage, 2),
        "n_rows": len(a),
        "n_predicted": int(valid_mask.sum()),
    }
    return result


def build_comparison_table(results: Dict[str, Dict[str, object]]) -> pd.DataFrame:
    rows = list(results.values())
    table = pd.DataFrame(rows)
    cols = ["Model", "MAE", "RMSE", "MAPE", "sMAPE", "prediction_coverage_pct", "n_predicted", "n_rows"]
    table = table[cols]
    return table.sort_values("RMSE", na_position="last").reset_index(drop=True)


# ---------------------------------------------------------------------------
# Residual-based bounds & confidence
# ---------------------------------------------------------------------------

def compute_volume_buckets(series: pd.Series, n_buckets: int) -> Tuple[pd.Series, np.ndarray]:
    """Assigns each row a volume bucket (0=lowest .. n_buckets-1=highest)
    based on quantiles of `series` (typically RollingMean_4w, i.e. recent
    demand level). Returns (bucket_labels, bin_edges)."""
    try:
        buckets, edges = pd.qcut(series, q=n_buckets, labels=False, retbins=True, duplicates="drop")
    except ValueError:
        # Not enough unique values for the requested number of buckets.
        buckets, edges = pd.qcut(series, q=2, labels=False, retbins=True, duplicates="drop")
    return buckets, edges


def compute_residual_quantiles(
    val_actual: np.ndarray,
    val_pred: np.ndarray,
    val_volume_ref: pd.Series,
    n_buckets: int,
    lower_q: float,
    upper_q: float,
) -> Dict[int, Dict[str, float]]:
    """Computes, per volume bucket, the residual quantiles AND the sMAPE
    (for the confidence score) on the VALIDATION set."""
    residuals = val_actual - val_pred
    buckets, edges = compute_volume_buckets(val_volume_ref, n_buckets)

    stats: Dict[int, Dict[str, float]] = {}
    for b in sorted(pd.unique(buckets.dropna())):
        mask = buckets == b
        res_b = residuals[mask.values]
        act_b = val_actual[mask.values]
        pred_b = val_pred[mask.values]
        stats[int(b)] = {
            "q_lower": float(np.nanquantile(res_b, lower_q)),
            "q_upper": float(np.nanquantile(res_b, upper_q)),
            "smape": smape(act_b, pred_b),
            "n": int(mask.sum()),
        }
    stats["_bin_edges"] = edges.tolist()
    return stats


def assign_bucket_for_new_data(volume_ref: pd.Series, bin_edges: np.ndarray) -> pd.Series:
    """Assigns volume buckets to new (e.g. test/forecast) data using the
    bin edges learned on validation data — avoids leaking test/forecast
    distribution info back into the bucket definition."""
    edges = np.array(bin_edges)
    edges = edges.copy()
    edges[0] = -np.inf
    edges[-1] = np.inf
    return pd.cut(volume_ref, bins=edges, labels=False, include_lowest=True)


def apply_bounds_and_confidence(
    forecast_units: pd.Series,
    volume_ref: pd.Series,
    residual_stats: Dict[int, Dict[str, float]],
) -> pd.DataFrame:
    bin_edges = residual_stats["_bin_edges"]
    buckets = assign_bucket_for_new_data(volume_ref, bin_edges)

    lower_bounds, upper_bounds, confidences = [], [], []
    default_stats = {"q_lower": 0.0, "q_upper": 0.0, "smape": 100.0}
    for f, b in zip(forecast_units, buckets):
        s = residual_stats.get(int(b), default_stats) if pd.notna(b) else default_stats
        lb = max(0.0, f + s["q_lower"])
        ub = max(lb, f + s["q_upper"])
        conf = max(0.0, min(1.0, 1 - (s["smape"] / 100.0)))
        lower_bounds.append(round(lb))
        upper_bounds.append(round(ub))
        confidences.append(round(conf, 3))

    return pd.DataFrame(
        {"Lower_Bound": lower_bounds, "Upper_Bound": upper_bounds, "Forecast_Confidence": confidences}
    )


# ---------------------------------------------------------------------------
# Section 15 — Model performance analysis (segment-level, not just headline)
# ---------------------------------------------------------------------------

def analyze_performance_by_segment(
    test_df: pd.DataFrame,
    actual: np.ndarray,
    pred: np.ndarray,
    segment_col: str,
    min_rows: int = 10,
) -> pd.DataFrame:
    """Per-segment (e.g. per-SKU, per-DC, per-Category) MAE/RMSE/sMAPE,
    so poor performance for a subgroup cannot hide behind a good overall
    average. Segments with < min_rows test observations are still
    reported but flagged as low-sample."""
    tmp = test_df[[segment_col]].copy()
    tmp["_actual"] = actual
    tmp["_pred"] = pred
    rows = []
    for seg, g in tmp.groupby(segment_col):
        a, p = g["_actual"].values, g["_pred"].values
        rows.append({
            "segment": seg,
            "n": len(g),
            "MAE": mae(a, p),
            "RMSE": rmse(a, p),
            "sMAPE": smape(a, p),
            "low_sample": len(g) < min_rows,
        })
    out = pd.DataFrame(rows).sort_values("RMSE", ascending=False).reset_index(drop=True)
    return out


def identify_high_error_cases(
    test_df: pd.DataFrame, actual: np.ndarray, pred: np.ndarray, top_n: int = 25
) -> pd.DataFrame:
    tmp = test_df[["SKU_ID", "DC_ID", "Week_Start_Date"]].copy()
    tmp["Actual"] = actual
    tmp["Predicted"] = np.round(pred, 1)
    tmp["Abs_Error"] = np.abs(tmp["Actual"] - tmp["Predicted"])
    tmp["Pct_Error"] = np.where(tmp["Actual"] > 0, tmp["Abs_Error"] / tmp["Actual"] * 100, np.nan)
    return tmp.sort_values("Abs_Error", ascending=False).head(top_n).reset_index(drop=True)


def flag_weak_segments(
    sparse_demand_df: pd.DataFrame,
    new_product_df: pd.DataFrame,
    category_df: pd.DataFrame,
    dc_df: pd.DataFrame,
    seasonal_df: pd.DataFrame,
    smape_threshold: float = 30.0,
) -> Dict[str, list]:
    """Returns names of segments whose sMAPE exceeds `smape_threshold`,
    across each of the dimensions the spec asks about explicitly."""

    def _weak(df):
        return df.loc[df["sMAPE"] > smape_threshold, "segment"].tolist()

    return {
        "sparse_demand_skus": _weak(sparse_demand_df),
        "new_product_skus": _weak(new_product_df),
        "categories": _weak(category_df),
        "dcs": _weak(dc_df),
        "seasonal_products": _weak(seasonal_df),
    }


if __name__ == "__main__":
    # Standalone `python evaluate.py` — loads the trained model and test
    # set, and produces a detailed forecast_evaluation.csv report.
    import json

    from data_loader import load_raw_datasets
    from feature_engineering import build_feature_table, get_feature_and_target_columns
    from preprocessing import run_preprocessing
    from splitting import chronological_split
    from train import OrdinalEncoder
    from utils import MODELS_DIR, OUTPUTS_DIR, load_config

    cfg = load_config()
    model_path = MODELS_DIR / "xgboost_model.json"
    meta_path = MODELS_DIR / "model_metadata.json"
    if not model_path.exists():
        logger.error(f"No trained model found at {model_path}. Run `python train.py` first.")
        raise SystemExit(1)

    import xgboost as xgb

    # Loaded as a raw Booster to match how train.py saves it — see the
    # note in train.py's save step for why (sklearn-wrapper serialization
    # bug on some xgboost/scikit-learn version combinations).
    booster = xgb.Booster()
    booster.load_model(str(model_path))
    with open(meta_path) as f:
        metadata = json.load(f)

    dsets = load_raw_datasets(cfg)
    merged, _ = run_preprocessing(dsets)
    feat_df, _ = build_feature_table(
        merged, lags=cfg["features"]["lags"], rolling_windows=cfg["features"]["rolling_windows"]
    )
    train_df, val_df, test_df, _ = chronological_split(
        feat_df, "Week_Start_Date",
        cfg["split"]["train_frac"], cfg["split"]["val_frac"], cfg["split"]["test_frac"],
    )

    encoder = OrdinalEncoder()
    encoder.maps = metadata["encoder_maps"]
    test_enc = encoder.transform(test_df, metadata["categorical_columns"])
    X_test = test_enc[metadata["feature_columns"]]
    y_test = test_enc["Units_Sold"].astype(float).values

    dmat_test = xgb.DMatrix(X_test, feature_names=list(X_test.columns))
    pred = np.clip(booster.predict(dmat_test), 0, None)

    overall = evaluate_predictions("XGBoost", y_test, pred)
    logger.info(f"Overall test performance: {overall}")

    by_sku = analyze_performance_by_segment(test_df, y_test, pred, "SKU_ID")
    by_dc = analyze_performance_by_segment(test_df, y_test, pred, "DC_ID")
    by_category = analyze_performance_by_segment(test_df, y_test, pred, "Category")
    by_season = analyze_performance_by_segment(test_df, y_test, pred, "Season")

    sparse_skus = test_df.groupby("SKU_ID")["Units_Sold"].mean()
    sparse_sku_ids = sparse_skus[sparse_skus < sparse_skus.quantile(0.25)].index
    sparse_df = test_df.copy()
    sparse_df["_sparse_flag"] = np.where(sparse_df["SKU_ID"].isin(sparse_sku_ids), "sparse_demand", "normal_demand")
    by_sparsity = analyze_performance_by_segment(sparse_df, y_test, pred, "_sparse_flag")

    new_product_cutoff = 180  # days
    new_df = test_df.copy()
    new_df["_lifecycle_flag"] = np.where(
        new_df["Product_Age_Days"] < new_product_cutoff, "new_product", "established_product"
    )
    by_lifecycle = analyze_performance_by_segment(new_df, y_test, pred, "_lifecycle_flag")

    high_error = identify_high_error_cases(test_df, y_test, pred, top_n=25)

    weak_segments = flag_weak_segments(by_sparsity, by_lifecycle, by_category, by_dc, by_season)
    logger.info(f"Segments with sMAPE > 30%: {weak_segments}")

    error_report_path = OUTPUTS_DIR / "forecast_evaluation.csv"
    error_dist = pd.DataFrame({
        "Actual": y_test, "Predicted": pred, "Error": y_test - pred, "Abs_Error": np.abs(y_test - pred),
    })
    error_dist.to_csv(error_report_path, index=False)
    logger.info(f"Full test-set error distribution saved to {error_report_path}")

    by_sku.to_csv(OUTPUTS_DIR / "performance_by_sku.csv", index=False)
    by_dc.to_csv(OUTPUTS_DIR / "performance_by_dc.csv", index=False)
    by_category.to_csv(OUTPUTS_DIR / "performance_by_category.csv", index=False)
    by_season.to_csv(OUTPUTS_DIR / "performance_by_season.csv", index=False)
    high_error.to_csv(OUTPUTS_DIR / "high_error_cases.csv", index=False)
    with open(OUTPUTS_DIR / "weak_segments.json", "w") as f:
        json.dump(weak_segments, f, indent=2)

    logger.info("Detailed evaluation outputs written to outputs/")
