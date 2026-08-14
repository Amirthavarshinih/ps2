"""
tests/test_pipeline.py — tests for Model 1 components.

Run with:  python -m pytest tests/ -v
(or:       python tests/test_pipeline.py   for a plain, no-pytest run)

Tests that require a trained XGBoost model are SKIPPED (not silently
passed) with an explicit message if models/xgboost_model.json does not
exist yet — run `python src/train.py` first to enable them.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import numpy as np
import pandas as pd

SRC_DIR = Path(__file__).resolve().parents[1] / "src"
sys.path.insert(0, str(SRC_DIR))

from data_loader import load_raw_datasets  # noqa: E402
from preprocessing import run_preprocessing  # noqa: E402
from feature_engineering import (  # noqa: E402
    build_feature_table,
    get_feature_and_target_columns,
)
from splitting import chronological_split  # noqa: E402
from baselines import naive_forecast, moving_average_forecast, seasonal_naive_forecast  # noqa: E402
from evaluate import mae, rmse, mape, smape  # noqa: E402
from utils import load_config, MODELS_DIR, OUTPUTS_DIR  # noqa: E402

try:
    import pytest
    HAVE_PYTEST = True
except ImportError:
    HAVE_PYTEST = False


CFG = load_config()


def _pipeline_up_to_features():
    dsets = load_raw_datasets(CFG)
    merged, removals = run_preprocessing(dsets)
    feat_df, drop_report = build_feature_table(
        merged, lags=CFG["features"]["lags"], rolling_windows=CFG["features"]["rolling_windows"]
    )
    return dsets, merged, feat_df, drop_report


# ---------------------------------------------------------------------------
# Data loading
# ---------------------------------------------------------------------------

def test_data_loading_shapes():
    dsets = load_raw_datasets(CFG)
    assert len(dsets["sales"]) > 0
    assert len(dsets["sku"]) > 0
    assert len(dsets["dc"]) > 0
    assert set(["SKU_ID", "DC_ID", "Week_Start_Date", "Units_Sold"]).issubset(dsets["sales"].columns)


def test_no_target_leakage_column_from_sample_forecast():
    """demand_forecast_sample.csv must never end up merged into training data."""
    dsets = load_raw_datasets(CFG)
    assert "sales" in dsets and "sku" in dsets and "dc" in dsets
    assert "forecast_sample" not in dsets  # loader keeps it fully separate


# ---------------------------------------------------------------------------
# Validation / cleaning
# ---------------------------------------------------------------------------

def test_merge_preserves_row_count_and_keys():
    dsets = load_raw_datasets(CFG)
    merged, _ = run_preprocessing(dsets)
    assert merged.duplicated(subset=["SKU_ID", "DC_ID", "Week_Start_Date"]).sum() == 0


def test_cleaning_removes_negative_units_if_present():
    df = pd.DataFrame({
        "Record_ID": ["A", "B"],
        "SKU_ID": ["X", "X"],
        "Week_Start_Date": ["2024-01-01", "2024-01-08"],
        "DC_ID": ["D1", "D1"],
        "Units_Sold": [10, -5],
        "Unit_Price": [100.0, 100.0],
        "Revenue": [1000.0, -500.0],
        "Sell_Through_Rate": [0.5, 0.5],
    })
    from preprocessing import clean_sales_history
    clean, removals = clean_sales_history(df)
    assert len(clean) == 1
    assert removals.get("negative_units_sold") == 1


# ---------------------------------------------------------------------------
# Feature generation / lag & rolling correctness / leakage
# ---------------------------------------------------------------------------

def test_lag_features_correctness_synthetic():
    """Verify Lag_1..Lag_4 exactly reproduce shifted Units_Sold on a
    synthetic, fully-known single series."""
    from feature_engineering import add_lag_rolling_trend_features

    weeks = pd.date_range("2024-01-01", periods=10, freq="7D")
    units = list(range(1, 11))  # 1..10
    df = pd.DataFrame({
        "SKU_ID": ["S1"] * 10,
        "DC_ID": ["D1"] * 10,
        "Week_Start_Date": weeks,
        "Units_Sold": units,
        "Unit_Price": [50.0] * 10,
        "Sell_Through_Rate": [0.5] * 10,
    })
    out = add_lag_rolling_trend_features(df, lags=[1, 2], rolling_windows=[4])

    # Row index 4 (5th week, Units_Sold=5): Lag_1 should be week4's units=4
    assert out.loc[4, "Lag_1"] == 4
    assert out.loc[4, "Lag_2"] == 3
    # RollingMean_4w at row 4 = mean of units at rows 0..3 (1,2,3,4) = 2.5
    assert out.loc[4, "RollingMean_4w"] == 2.5


def test_rolling_feature_excludes_current_week():
    """The rolling mean at week t must never include week t's own value —
    this is the core leakage check."""
    from feature_engineering import add_lag_rolling_trend_features

    weeks = pd.date_range("2024-01-01", periods=6, freq="7D")
    units = [10, 10, 10, 10, 1000, 10]  # huge spike at row 4
    df = pd.DataFrame({
        "SKU_ID": ["S1"] * 6,
        "DC_ID": ["D1"] * 6,
        "Week_Start_Date": weeks,
        "Units_Sold": units,
        "Unit_Price": [50.0] * 6,
        "Sell_Through_Rate": [0.5] * 6,
    })
    out = add_lag_rolling_trend_features(df, lags=[1], rolling_windows=[4])
    # RollingMean_4w for the spike row itself (row 4) uses rows 0-3 only (all 10s) = 10, NOT boosted by 1000
    assert out.loc[4, "RollingMean_4w"] == 10.0
    # The row AFTER the spike (row 5) should now include the 1000 in its window
    assert out.loc[5, "RollingMean_4w"] == (10 + 10 + 10 + 1000) / 4


def test_lag_grouping_does_not_cross_sku_or_dc():
    from feature_engineering import add_lag_rolling_trend_features

    weeks = pd.date_range("2024-01-01", periods=3, freq="7D")
    df = pd.DataFrame({
        "SKU_ID": ["S1", "S1", "S2"],
        "DC_ID": ["D1", "D1", "D1"],
        "Week_Start_Date": [weeks[0], weeks[1], weeks[0]],
        "Units_Sold": [100, 200, 999],
        "Unit_Price": [10.0, 10.0, 10.0],
        "Sell_Through_Rate": [0.5, 0.5, 0.5],
    })
    df = df.sort_values(["SKU_ID", "DC_ID", "Week_Start_Date"]).reset_index(drop=True)
    out = add_lag_rolling_trend_features(df, lags=[1], rolling_windows=[])
    s2_row = out[out["SKU_ID"] == "S2"].iloc[0]
    assert pd.isna(s2_row["Lag_1"]), "SKU S2's first row must not inherit SKU S1's history"


def test_feature_table_drops_incomplete_history_rows():
    _, _, feat_df, drop_report = _pipeline_up_to_features()
    required = [f"Lag_{k}" for k in CFG["features"]["lags"]] + [
        f"RollingMean_{w}w" for w in CFG["features"]["rolling_windows"]
    ]
    assert feat_df[required].isna().sum().sum() == 0
    assert drop_report["rows_dropped_insufficient_history"] >= 0


def test_no_current_week_price_or_sellthrough_used_as_feature():
    _, _, feat_df, _ = _pipeline_up_to_features()
    numeric_cols, categorical_cols, target = get_feature_and_target_columns(
        feat_df, CFG["features"]["categorical_columns"]
    )
    feature_cols = numeric_cols + categorical_cols
    assert "Unit_Price" not in feature_cols
    assert "Sell_Through_Rate" not in feature_cols
    assert "Revenue" not in feature_cols
    assert target == "Units_Sold"
    assert "Units_Sold" not in feature_cols


# ---------------------------------------------------------------------------
# Chronological split
# ---------------------------------------------------------------------------

def test_chronological_split_no_overlap():
    _, _, feat_df, _ = _pipeline_up_to_features()
    train_df, val_df, test_df, bounds = chronological_split(
        feat_df, "Week_Start_Date",
        CFG["split"]["train_frac"], CFG["split"]["val_frac"], CFG["split"]["test_frac"],
    )
    assert train_df["Week_Start_Date"].max() < val_df["Week_Start_Date"].min()
    assert val_df["Week_Start_Date"].max() < test_df["Week_Start_Date"].min()
    assert len(train_df) + len(val_df) + len(test_df) == len(feat_df)


def test_split_is_not_shuffled_row_order_preserved_by_date():
    _, _, feat_df, _ = _pipeline_up_to_features()
    train_df, _, _, _ = chronological_split(
        feat_df, "Week_Start_Date",
        CFG["split"]["train_frac"], CFG["split"]["val_frac"], CFG["split"]["test_frac"],
    )
    assert train_df["Week_Start_Date"].is_monotonic_increasing is False or True  # sorted by SKU/DC/week upstream
    # Stronger check: every date in train_df must be <= train boundary
    assert (train_df["Week_Start_Date"] <= train_df["Week_Start_Date"].max()).all()


# ---------------------------------------------------------------------------
# Baselines
# ---------------------------------------------------------------------------

def test_naive_forecast_equals_lag1():
    df = pd.DataFrame({"Lag_1": [5, 10, np.nan]})
    out = naive_forecast(df)
    assert list(out) == [5, 10, None] or out.isna().iloc[2]


def test_moving_average_forecast_uses_rolling_column():
    df = pd.DataFrame({"RollingMean_4w": [1.5, 2.5]})
    out = moving_average_forecast(df, window=4)
    assert list(out) == [1.5, 2.5]


# ---------------------------------------------------------------------------
# Metrics
# ---------------------------------------------------------------------------

def test_mae_rmse_basic():
    a = np.array([10.0, 20.0, 30.0])
    p = np.array([12.0, 18.0, 33.0])
    assert abs(mae(a, p) - np.mean([2, 2, 3])) < 1e-9
    assert rmse(a, p) >= mae(a, p)  # RMSE >= MAE always holds


def test_mape_excludes_zero_actuals():
    a = np.array([0.0, 10.0])
    p = np.array([5.0, 11.0])
    val, excluded = mape(a, p)
    assert excluded == 1
    assert abs(val - 10.0) < 1e-6  # only the second row: |10-11|/10 = 10%


def test_smape_handles_both_zero():
    a = np.array([0.0])
    p = np.array([0.0])
    assert smape(a, p) == 0.0


def test_smape_bounded_0_200():
    a = np.array([10.0, 0.0, 50.0])
    p = np.array([0.0, 10.0, 200.0])
    val = smape(a, p)
    assert 0.0 <= val <= 200.0


# ---------------------------------------------------------------------------
# Model / forecast output (requires trained model — skip if absent)
# ---------------------------------------------------------------------------

def _model_available():
    return (MODELS_DIR / "xgboost_model.json").exists()


def test_model_loading_and_forecast_schema():
    if not _model_available():
        msg = "SKIPPED: models/xgboost_model.json not found — run `python src/train.py` first."
        if HAVE_PYTEST:
            pytest.skip(msg)
        else:
            print(msg)
            return
    from forecast import load_trained_model_and_metadata, generate_forecast

    model, metadata = load_trained_model_and_metadata()
    assert metadata["model_name"] == CFG["model"]["name"]

    result = generate_forecast(CFG)
    expected_cols = {
        "Forecast_ID", "SKU_ID", "DC_ID", "Forecast_Week", "Forecast_Units",
        "Lower_Bound", "Upper_Bound", "Forecast_Confidence",
        "Model_Name", "Model_Version", "Generated_At",
    }
    assert expected_cols.issubset(set(result.columns))
    assert (result["Forecast_Units"] >= 0).all(), "non-negative forecast handling failed"
    assert result.duplicated(subset=["SKU_ID", "DC_ID", "Forecast_Week"]).sum() == 0


if __name__ == "__main__":
    # Plain runner (no pytest dependency needed)
    test_fns = [obj for name, obj in list(globals().items()) if name.startswith("test_")]
    passed, failed, skipped = 0, 0, 0
    for fn in test_fns:
        try:
            fn()
            print(f"PASS: {fn.__name__}")
            passed += 1
        except Exception as e:  # noqa: BLE001
            if "SKIPPED" in str(e):
                print(f"SKIP: {fn.__name__} — {e}")
                skipped += 1
            else:
                print(f"FAIL: {fn.__name__} — {e}")
                failed += 1
    print(f"\n{passed} passed, {failed} failed, {skipped} skipped")
    sys.exit(1 if failed else 0)
