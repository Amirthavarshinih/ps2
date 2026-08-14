"""
splitting.py — chronological train/validation/test split.

The split is made on the WEEKLY TIMELINE (sorted unique Week_Start_Date
values), not on row count and not shuffled, so every SKU/DC series is cut
at the same calendar boundary and the test period always represents
calendar weeks that are strictly after the training and validation
periods for every series.
"""

from __future__ import annotations

from typing import Dict, Tuple

import pandas as pd

from utils import get_logger

logger = get_logger(__name__)


def chronological_split(
    df: pd.DataFrame,
    date_col: str,
    train_frac: float,
    val_frac: float,
    test_frac: float,
) -> Tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame, Dict[str, str]]:
    assert abs(train_frac + val_frac + test_frac - 1.0) < 1e-6, "split fractions must sum to 1.0"

    weeks = sorted(df[date_col].unique())
    n_weeks = len(weeks)
    n_train = int(round(n_weeks * train_frac))
    n_val = int(round(n_weeks * val_frac))
    # remainder goes to test to avoid rounding gaps/overlaps
    n_test = n_weeks - n_train - n_val

    train_weeks = weeks[:n_train]
    val_weeks = weeks[n_train:n_train + n_val]
    test_weeks = weeks[n_train + n_val:]

    train_df = df[df[date_col].isin(train_weeks)].copy()
    val_df = df[df[date_col].isin(val_weeks)].copy()
    test_df = df[df[date_col].isin(test_weeks)].copy()

    boundaries = {
        "train_start": str(min(train_weeks)),
        "train_end": str(max(train_weeks)),
        "val_start": str(min(val_weeks)),
        "val_end": str(max(val_weeks)),
        "test_start": str(min(test_weeks)),
        "test_end": str(max(test_weeks)),
        "n_train_weeks": len(train_weeks),
        "n_val_weeks": len(val_weeks),
        "n_test_weeks": len(test_weeks),
    }

    logger.info(f"Training date range:   {boundaries['train_start']} -> {boundaries['train_end']} "
                f"({boundaries['n_train_weeks']} weeks, {len(train_df)} rows)")
    logger.info(f"Validation date range: {boundaries['val_start']} -> {boundaries['val_end']} "
                f"({boundaries['n_val_weeks']} weeks, {len(val_df)} rows)")
    logger.info(f"Testing date range:    {boundaries['test_start']} -> {boundaries['test_end']} "
                f"({boundaries['n_test_weeks']} weeks, {len(test_df)} rows)")

    assert max(train_weeks) < min(val_weeks), "train/val overlap or misorder"
    assert max(val_weeks) < min(test_weeks), "val/test overlap or misorder"
    logger.info("Verified: max(train_date) < min(val_date) < ... < min(test_date) holds.")

    return train_df, val_df, test_df, boundaries


if __name__ == "__main__":
    from data_loader import load_raw_datasets
    from preprocessing import run_preprocessing
    from feature_engineering import build_feature_table
    from utils import load_config

    cfg = load_config()
    dsets = load_raw_datasets(cfg)
    merged, _ = run_preprocessing(dsets)
    feat_df, _ = build_feature_table(
        merged, lags=cfg["features"]["lags"], rolling_windows=cfg["features"]["rolling_windows"]
    )
    tr, va, te, bounds = chronological_split(
        feat_df, "Week_Start_Date",
        cfg["split"]["train_frac"], cfg["split"]["val_frac"], cfg["split"]["test_frac"],
    )
    print(bounds)
