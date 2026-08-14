"""
feature_engineering.py — builds the model-ready feature table.

LEAKAGE PREVENTION (read this before touching this file):

Every feature computed here for a row at (SKU_ID, DC_ID, week=t) uses ONLY
information dated strictly BEFORE t:

  - Lag_k               = Units_Sold at week (t - k)                → past
  - RollingMean_kw       = mean(Units_Sold) over weeks [t-k, t-1]     → past
  - Recent_Growth        = ratio of two past rolling means            → past
  - Demand_Change        = Lag_1 - Lag_2                              → past
  - Price_Change         = Unit_Price(t-1) - Unit_Price(t-2)          → past
  - Sell_Through_Lag_1   = Sell_Through_Rate at week (t-1)            → past
  - Product_Age / Weeks_Since_Launch  = calendar distance from
    Launch_Date to week t                                             → known in advance, not target-derived
  - Month/Week/Quarter/Season         = calendar features of week t   → known in advance

All lag/rolling operations are computed via pandas `.shift()` /
`.rolling()` **grouped by (SKU_ID, DC_ID)** so one series never leaks into
another series's history.

The current week's own Unit_Price/Sell_Through_Rate/Units_Sold are NEVER
used as features for that same week's prediction — only their *lagged*
values are. `Units_Sold` itself is excluded from the feature matrix
entirely (it is the target).

Rows at the very start of a SKU/DC series (before 4 weeks of history
exist) will have NaN lag/rolling features. These rows are dropped before
training (documented count logged) rather than imputed with a fabricated
value, since a fabricated "no history" value would itself bias the model.
"""

from __future__ import annotations

from typing import Dict, List, Tuple

import numpy as np
import pandas as pd

from utils import get_logger

logger = get_logger(__name__)

SEASON_MAP_NORTHERN = {
    12: "Winter", 1: "Winter", 2: "Winter",
    3: "Spring", 4: "Spring", 5: "Spring",
    6: "Summer", 7: "Summer", 8: "Summer",
    9: "Autumn", 10: "Autumn", 11: "Autumn",
}


def add_calendar_features(df: pd.DataFrame, date_col: str = "Week_Start_Date") -> pd.DataFrame:
    df = df.copy()
    dt = df[date_col]
    df["Month"] = dt.dt.month
    df["Week"] = dt.dt.isocalendar().week.astype(int)
    df["Week_Of_Year"] = df["Week"]
    df["Quarter"] = dt.dt.quarter
    df["Calendar_Season"] = df["Month"].map(SEASON_MAP_NORTHERN)
    return df


def add_lifecycle_features(df: pd.DataFrame) -> pd.DataFrame:
    df = df.copy()
    age_days = (df["Week_Start_Date"] - df["Launch_Date"]).dt.days
    df["Product_Age_Days"] = age_days
    df["Weeks_Since_Launch"] = (age_days / 7).astype(float)
    # Negative values would mean a sale before launch; already validated as
    # zero-occurrence in this dataset (see validation.py), but guard anyway.
    df.loc[df["Weeks_Since_Launch"] < 0, "Weeks_Since_Launch"] = np.nan
    return df


def add_lag_rolling_trend_features(
    df: pd.DataFrame,
    lags: List[int],
    rolling_windows: List[int],
) -> pd.DataFrame:
    """Adds lag, rolling, trend and lagged-commercial features.

    Requires df to be sorted by (SKU_ID, DC_ID, Week_Start_Date), which the
    caller (build_feature_table) guarantees.
    """
    df = df.copy()
    grp = df.groupby(["SKU_ID", "DC_ID"], sort=False)

    # --- Lags of the target ---
    for k in lags:
        df[f"Lag_{k}"] = grp["Units_Sold"].shift(k)

    # --- Rolling means computed on PAST values only: shift(1) first, then
    #     roll, so the current week's own Units_Sold never enters its own
    #     rolling average. ---
    shifted_units = grp["Units_Sold"].shift(1)
    df["_shifted_units"] = shifted_units
    for w in rolling_windows:
        df[f"RollingMean_{w}w"] = (
            df.groupby(["SKU_ID", "DC_ID"], sort=False)["_shifted_units"]
            .rolling(window=w, min_periods=w)
            .mean()
            .reset_index(level=[0, 1], drop=True)
        )
    df.drop(columns=["_shifted_units"], inplace=True)

    # --- Trend features (past-only) ---
    if 4 in rolling_windows and 12 in rolling_windows:
        df["Recent_Growth"] = (df["RollingMean_4w"] - df["RollingMean_12w"]) / df[
            "RollingMean_12w"
        ].replace(0, np.nan)
    elif len(rolling_windows) >= 2:
        w_short, w_long = sorted(rolling_windows)[0], sorted(rolling_windows)[-1]
        df["Recent_Growth"] = (df[f"RollingMean_{w_short}w"] - df[f"RollingMean_{w_long}w"]) / df[
            f"RollingMean_{w_long}w"
        ].replace(0, np.nan)

    if 1 in lags and 2 in lags:
        df["Demand_Change"] = df["Lag_1"] - df["Lag_2"]

    # --- Lagged commercial features (Price, Price_Change, Sell-through) ---
    df["Price_Lag_1"] = grp["Unit_Price"].shift(1)
    price_lag_2 = grp["Unit_Price"].shift(2)
    df["Price_Change"] = df["Price_Lag_1"] - price_lag_2
    df["Sell_Through_Lag_1"] = grp["Sell_Through_Rate"].shift(1)

    return df


def build_feature_table(
    merged: pd.DataFrame,
    lags: List[int],
    rolling_windows: List[int],
) -> Tuple[pd.DataFrame, Dict[str, int]]:
    """Builds the full model-ready feature table from the merged base
    table produced by preprocessing.merge_datasets.

    Returns (feature_df, drop_report) where drop_report documents how many
    rows were dropped for lacking sufficient lag/rolling history.
    """
    df = merged.sort_values(["SKU_ID", "DC_ID", "Week_Start_Date"]).reset_index(drop=True)

    df = add_calendar_features(df)
    df = add_lifecycle_features(df)
    df = add_lag_rolling_trend_features(df, lags=lags, rolling_windows=rolling_windows)

    required_feature_cols = [f"Lag_{k}" for k in lags] + [
        f"RollingMean_{w}w" for w in rolling_windows
    ]
    n_before = len(df)
    has_full_history = df[required_feature_cols].notna().all(axis=1)
    n_dropped = int((~has_full_history).sum())
    logger.info(
        f"build_feature_table: dropping {n_dropped}/{n_before} rows lacking full "
        f"lag/rolling history (insufficient prior weeks for that SKU/DC series)"
    )
    df = df[has_full_history].reset_index(drop=True)

    drop_report = {
        "rows_before_history_filter": n_before,
        "rows_dropped_insufficient_history": n_dropped,
        "rows_after_history_filter": len(df),
    }
    return df, drop_report


def get_feature_and_target_columns(
    df: pd.DataFrame, categorical_columns: List[int]
) -> Tuple[List[str], List[str], str]:
    """Returns (numeric_feature_cols, categorical_feature_cols, target_col).

    Explicitly excludes: identifiers not usable as features (Record_ID,
    DC_Record_ID, Style_Name free text), raw current-week commercial
    columns (Unit_Price, Revenue, Sell_Through_Rate — using the CURRENT
    week's own price/sell-through would be leakage since those are
    realized alongside/after the sale), the target itself, and the date
    columns used only to derive calendar/lifecycle features.
    """
    target_col = "Units_Sold"

    exclude = {
        "Record_ID", "DC_Record_ID", "Style_Name", "DC_Name_dc",
        "Week_Start_Date", "Launch_Date",
        "Unit_Price", "Revenue", "Sell_Through_Rate",  # current-week values: leakage
        target_col,
    }

    categorical_cols = [c for c in categorical_columns if c in df.columns]
    numeric_cols = [
        c for c in df.columns
        if c not in exclude and c not in categorical_cols and pd.api.types.is_numeric_dtype(df[c])
    ]

    return numeric_cols, categorical_cols, target_col


if __name__ == "__main__":
    from data_loader import load_raw_datasets
    from preprocessing import run_preprocessing
    from utils import load_config

    cfg = load_config()
    dsets = load_raw_datasets(cfg)
    merged, _ = run_preprocessing(dsets)
    feat_df, drop_report = build_feature_table(
        merged, lags=cfg["features"]["lags"], rolling_windows=cfg["features"]["rolling_windows"]
    )
    print(feat_df.shape)
    print(drop_report)
    num_cols, cat_cols, target = get_feature_and_target_columns(
        feat_df, cfg["features"]["categorical_columns"]
    )
    print("numeric:", num_cols)
    print("categorical:", cat_cols)
