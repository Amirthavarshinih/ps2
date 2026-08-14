"""
forecast.py — generates future demand forecasts using the trained model.

Usage:
    python forecast.py

Produces outputs/forecasts.csv matching the P2 schema:
    Forecast_ID, SKU_ID, DC_ID, Forecast_Week, Forecast_Units,
    Lower_Bound, Upper_Bound, Forecast_Confidence,
    Model_Name, Model_Version, Generated_At

HOW THE FORECAST HORIZON IS DETERMINED
----------------------------------------
The horizon is NOT a hardcoded date. It is `forecast.horizon_weeks` in
model_config.yaml (default 4), applied relative to the week AFTER the
last observed week in Sales_History.csv. Changing that config value
changes how many future weeks are generated — no code edit required.

HOW FUTURE FEATURES ARE BUILT WITHOUT LEAKAGE
------------------------------------------------
Future weeks obviously have no realized Units_Sold/Price/Sell-through.
Lag and rolling features for the FIRST forecast week are built entirely
from actually-observed history (the real last 12 weeks per SKU/DC).
For subsequent forecast weeks within the horizon, this pipeline forecasts
iteratively/recursively: each week's own prediction becomes the "Lag_1"
input for the next week's prediction (a standard, documented approach for
multi-step tree-based forecasting). This is stated explicitly here rather
than hidden, since it does introduce compounding uncertainty for later
weeks in the horizon.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd

from data_loader import load_raw_datasets, load_sample_forecast_schema
from evaluate import apply_bounds_and_confidence
from feature_engineering import add_calendar_features, add_lifecycle_features
from preprocessing import run_preprocessing
from utils import MODELS_DIR, OUTPUTS_DIR, get_logger, load_config

logger = get_logger(__name__)


def load_trained_model_and_metadata():
    """Loads the trained model as a raw xgboost.Booster (see train.py's
    save step for why we don't use the sklearn XGBRegressor wrapper for
    serialization). Returns (booster, metadata)."""
    import xgboost as xgb

    model_path = MODELS_DIR / "xgboost_model.json"
    meta_path = MODELS_DIR / "model_metadata.json"
    if not model_path.exists() or not meta_path.exists():
        raise FileNotFoundError(
            f"Trained model not found at {model_path}. Run `python train.py` first."
        )
    booster = xgb.Booster()
    booster.load_model(str(model_path))
    with open(meta_path) as f:
        metadata = json.load(f)
    return booster, metadata


def _predict(booster, X: pd.DataFrame) -> np.ndarray:
    import xgboost as xgb

    dmat = xgb.DMatrix(X, feature_names=list(X.columns))
    return booster.predict(dmat)


def _encode_categoricals(df: pd.DataFrame, encoder_maps: dict, categorical_cols: list) -> pd.DataFrame:
    out = df.copy()
    for c in categorical_cols:
        m = encoder_maps.get(c, {})
        out[c] = out[c].astype(str).map(m).fillna(0).astype(int)
    return out


def build_forecast_rows(
    merged: pd.DataFrame,
    horizon_weeks: int,
    only_active: bool,
) -> pd.DataFrame:
    """Builds one row per (SKU_ID, DC_ID, future week) to be forecast,
    carrying forward the static SKU/DC attributes needed for features."""
    last_week = merged["Week_Start_Date"].max()
    future_weeks = [last_week + pd.Timedelta(weeks=i) for i in range(1, horizon_weeks + 1)]

    combos = merged[["SKU_ID", "DC_ID"]].drop_duplicates()
    if only_active:
        active_skus = merged.loc[merged["Status"] == "Active", "SKU_ID"].unique()
        n_before = len(combos)
        combos = combos[combos["SKU_ID"].isin(active_skus)]
        logger.info(
            f"Restricting forecast to Active SKUs: {len(combos)}/{n_before} SKU/DC combos retained"
        )

    static_cols = [
        "SKU_ID", "DC_ID", "Style_Name", "Category", "Sub_Category", "Fabric_Type",
        "Color", "Size", "Season", "Launch_Date", "Base_Price", "Status",
        "DC_Name", "Primary_Plant_ID", "Reorder_Point_Units", "Safety_Stock_Units",
        "Service_Level_Target", "Lead_Time_Days",
    ]
    static_cols = [c for c in static_cols if c in merged.columns]
    static_attrs = merged[static_cols].drop_duplicates(subset=["SKU_ID", "DC_ID"])

    rows = []
    for week in future_weeks:
        block = combos.merge(static_attrs, on=["SKU_ID", "DC_ID"], how="left")
        block["Week_Start_Date"] = week
        rows.append(block)
    forecast_base = pd.concat(rows, ignore_index=True)
    return forecast_base.sort_values(["SKU_ID", "DC_ID", "Week_Start_Date"]).reset_index(drop=True)


def generate_forecast(config: dict | None = None) -> pd.DataFrame:
    if config is None:
        config = load_config()

    booster, metadata = load_trained_model_and_metadata()
    feature_cols = metadata["feature_columns"]
    categorical_cols = metadata["categorical_columns"]
    encoder_maps = metadata["encoder_maps"]
    residual_stats_raw = metadata["residual_stats"]
    residual_stats = {
        (int(k) if k != "_bin_edges" else k): v for k, v in residual_stats_raw.items()
    }

    datasets = load_raw_datasets(config)
    merged, _ = run_preprocessing(datasets)

    # Schema reference only — confirm expected output columns match.
    sample_schema = load_sample_forecast_schema(config)
    expected_cols = list(sample_schema.columns)

    horizon = config["forecast"]["horizon_weeks"]
    only_active = config["forecast"]["only_active_skus"]
    forecast_base = build_forecast_rows(merged, horizon, only_active)

    # Recursive multi-step forecasting: maintain a working history table
    # (real history + predictions made so far) per (SKU_ID, DC_ID), and
    # recompute lag/rolling features from it before each week's prediction.
    history = merged[["SKU_ID", "DC_ID", "Week_Start_Date", "Units_Sold", "Unit_Price", "Sell_Through_Rate"]].copy()

    lags = config["features"]["lags"]
    rolling_windows = config["features"]["rolling_windows"]

    all_predictions = []
    future_weeks = sorted(forecast_base["Week_Start_Date"].unique())

    for week in future_weeks:
        week_rows = forecast_base[forecast_base["Week_Start_Date"] == week].copy()

        # Build lag/rolling features from `history` (real + predicted so far)
        hist_sorted = history.sort_values(["SKU_ID", "DC_ID", "Week_Start_Date"])
        feat_rows = []
        for _, row in week_rows.iterrows():
            series = hist_sorted[
                (hist_sorted["SKU_ID"] == row["SKU_ID"]) & (hist_sorted["DC_ID"] == row["DC_ID"])
            ]
            series = series[series["Week_Start_Date"] < week]
            feat = {}
            for k in lags:
                feat[f"Lag_{k}"] = series["Units_Sold"].iloc[-k] if len(series) >= k else np.nan
            for w in rolling_windows:
                feat[f"RollingMean_{w}w"] = (
                    series["Units_Sold"].iloc[-w:].mean() if len(series) >= w else np.nan
                )
            if "RollingMean_4w" in feat and "RollingMean_12w" in feat and feat["RollingMean_12w"]:
                feat["Recent_Growth"] = (
                    (feat["RollingMean_4w"] - feat["RollingMean_12w"]) / feat["RollingMean_12w"]
                    if feat["RollingMean_12w"] else np.nan
                )
            if "Lag_1" in feat and "Lag_2" in feat:
                feat["Demand_Change"] = feat["Lag_1"] - feat["Lag_2"] if pd.notna(feat["Lag_1"]) and pd.notna(feat["Lag_2"]) else np.nan
            price_series = series["Unit_Price"]
            feat["Price_Lag_1"] = price_series.iloc[-1] if len(price_series) >= 1 else np.nan
            feat["Price_Change"] = (
                (price_series.iloc[-1] - price_series.iloc[-2])
                if len(price_series) >= 2 else np.nan
            )
            st_series = series["Sell_Through_Rate"]
            feat["Sell_Through_Lag_1"] = st_series.iloc[-1] if len(st_series) >= 1 else np.nan
            feat_rows.append(feat)

        feat_df = pd.DataFrame(feat_rows, index=week_rows.index)
        week_full = pd.concat([week_rows, feat_df], axis=1)
        week_full = add_calendar_features(week_full)
        week_full = add_lifecycle_features(week_full)

        # Rows still missing required lag history (new SKU/DC with < required
        # history) cannot be safely forecast — excluded and logged, not
        # fabricated with a placeholder.
        required = [f"Lag_{k}" for k in lags] + [f"RollingMean_{w}w" for w in rolling_windows]
        has_history = week_full[required].notna().all(axis=1)
        n_skipped = int((~has_history).sum())
        if n_skipped:
            logger.warning(
                f"Week {week.date()}: skipping {n_skipped} SKU/DC combos lacking sufficient "
                "history for lag/rolling features"
            )
        week_full = week_full[has_history].copy()

        X = _encode_categoricals(week_full, encoder_maps, categorical_cols)
        for c in feature_cols:
            if c not in X.columns:
                X[c] = 0
        X = X[feature_cols]

        preds = np.clip(_predict(booster, X), 0, None)
        week_full["Forecast_Units_raw"] = preds

        all_predictions.append(week_full)

        # Feed predictions back into history for next week's recursive lags.
        new_hist = week_full[["SKU_ID", "DC_ID", "Week_Start_Date"]].copy()
        new_hist["Units_Sold"] = preds
        new_hist["Unit_Price"] = week_full["Base_Price"]  # best-known future price proxy
        new_hist["Sell_Through_Rate"] = week_full.get("Sell_Through_Lag_1", np.nan)
        history = pd.concat([history, new_hist], ignore_index=True)

    result = pd.concat(all_predictions, ignore_index=True)

    bounds_conf = apply_bounds_and_confidence(
        forecast_units=result["Forecast_Units_raw"],
        volume_ref=result["RollingMean_4w"],
        residual_stats=residual_stats,
    )
    result = pd.concat([result.reset_index(drop=True), bounds_conf.reset_index(drop=True)], axis=1)

    result["Forecast_Units"] = result["Forecast_Units_raw"].round().astype(int)
    result["Forecast_Week"] = result["Week_Start_Date"].dt.strftime("%Y-%m-%d")
    result["Model_Name"] = metadata["model_name"]
    result["Model_Version"] = metadata["model_version"]
    result["Generated_At"] = datetime.now(timezone.utc).isoformat()

    result = result.sort_values(["SKU_ID", "DC_ID", "Forecast_Week"]).reset_index(drop=True)
    result["Forecast_ID"] = [f"FC-{i+1:06d}" for i in range(len(result))]

    output_cols = [
        "Forecast_ID", "SKU_ID", "DC_ID", "Forecast_Week", "Forecast_Units",
        "Lower_Bound", "Upper_Bound", "Forecast_Confidence",
        "Model_Name", "Model_Version", "Generated_At",
    ]
    final = result[output_cols].copy()

    # Duplicate-key check required by spec.
    dup = final.duplicated(subset=["SKU_ID", "DC_ID", "Forecast_Week"]).sum()
    if dup:
        raise ValueError(f"{dup} duplicate (SKU_ID, DC_ID, Forecast_Week) rows produced — aborting.")

    missing_expected = set(expected_cols) - set(final.columns)
    if missing_expected:
        logger.warning(f"Output missing columns present in sample schema: {missing_expected}")

    out_path = OUTPUTS_DIR / "forecasts.csv"
    final.to_csv(out_path, index=False)
    logger.info(f"Forecast written to {out_path} ({len(final)} rows, {final['SKU_ID'].nunique()} SKUs, "
                f"{final['DC_ID'].nunique()} DCs, weeks {final['Forecast_Week'].min()}..{final['Forecast_Week'].max()})")

    return final


if __name__ == "__main__":
    generate_forecast()
