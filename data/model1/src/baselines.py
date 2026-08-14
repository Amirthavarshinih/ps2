"""
baselines.py — Naive, Moving Average, and Seasonal Naive baseline
forecasts, evaluated on the same test period as XGBoost.

All baselines are computed using only lag/rolling features already built
in feature_engineering.py (Lag_1..Lag_4, RollingMean_*w), so they are
leakage-safe by construction — no new backward-looking computation is
introduced here.
"""

from __future__ import annotations

from typing import Dict, Optional

import numpy as np
import pandas as pd

from utils import get_logger

logger = get_logger(__name__)


def naive_forecast(df: pd.DataFrame) -> pd.Series:
    """Forecast = previous period demand (Lag_1)."""
    return df["Lag_1"]


def moving_average_forecast(df: pd.DataFrame, window: int) -> pd.Series:
    """Forecast = historical moving average over `window` weeks
    (uses the matching RollingMean_{window}w feature if it exists;
    otherwise computed the same past-only way as feature_engineering)."""
    col = f"RollingMean_{window}w"
    if col in df.columns:
        return df[col]
    raise KeyError(
        f"{col} not found in feature table — add {window} to features.rolling_windows "
        "in model_config.yaml, or pass a window that was already engineered."
    )


def seasonal_naive_forecast(
    merged_full_history: pd.DataFrame,
    target_df: pd.DataFrame,
    lag_weeks: int,
) -> pd.Series:
    """Forecast = actual demand from `lag_weeks` weeks ago for the same
    (SKU_ID, DC_ID). Requires the FULL (pre-split) history to look back
    `lag_weeks`, since that may fall outside the current row's own split.
    Only past information (a full `lag_weeks` weeks earlier, i.e. always
    before the current row's date) is used, so this remains leakage-safe.

    Returns NaN where insufficient history exists (e.g. lag_weeks=52 but
    the SKU/DC series has < 52 weeks of prior history) — these are
    reported, not fabricated.
    """
    hist = merged_full_history[["SKU_ID", "DC_ID", "Week_Start_Date", "Units_Sold"]].copy()
    hist = hist.rename(columns={"Units_Sold": "_seasonal_ref_units"})
    hist["_ref_date"] = hist["Week_Start_Date"] + pd.Timedelta(weeks=lag_weeks)

    lookup = target_df[["SKU_ID", "DC_ID", "Week_Start_Date"]].copy()
    lookup = lookup.merge(
        hist[["SKU_ID", "DC_ID", "_ref_date", "_seasonal_ref_units"]],
        left_on=["SKU_ID", "DC_ID", "Week_Start_Date"],
        right_on=["SKU_ID", "DC_ID", "_ref_date"],
        how="left",
    )
    return lookup["_seasonal_ref_units"].values


def evaluate_baseline_coverage(name: str, preds: pd.Series) -> Dict[str, object]:
    n = len(preds)
    n_valid = int(preds.notna().sum()) if hasattr(preds, "notna") else int(np.sum(~np.isnan(preds)))
    return {
        "baseline": name,
        "rows": n,
        "rows_with_prediction": n_valid,
        "coverage_pct": round(100 * n_valid / n, 2) if n else 0.0,
    }


def compute_all_baselines(
    merged_full_history: pd.DataFrame,
    test_df: pd.DataFrame,
    moving_average_window: int,
    seasonal_naive_lag_weeks: int,
) -> Dict[str, np.ndarray]:
    preds = {}

    naive = naive_forecast(test_df)
    preds["Naive"] = naive.values
    cov = evaluate_baseline_coverage("Naive", naive)
    logger.info(f"Baseline coverage: {cov}")

    ma = moving_average_forecast(test_df, window=moving_average_window)
    preds["Moving_Average"] = ma.values
    cov = evaluate_baseline_coverage("Moving_Average", ma)
    logger.info(f"Baseline coverage: {cov}")

    seasonal = seasonal_naive_forecast(merged_full_history, test_df, seasonal_naive_lag_weeks)
    seasonal_series = pd.Series(seasonal)
    cov = evaluate_baseline_coverage("Seasonal_Naive", seasonal_series)
    logger.info(f"Baseline coverage: {cov}")
    if cov["rows_with_prediction"] == 0:
        logger.warning(
            f"Seasonal_Naive has 0% coverage — the available history does not span "
            f"{seasonal_naive_lag_weeks} weeks prior to the test period for any SKU/DC series. "
            "This is reported honestly rather than fabricated; Seasonal_Naive will be excluded "
            "from headline comparison and noted as unsupported by available history."
        )
    preds["Seasonal_Naive"] = seasonal

    return preds
