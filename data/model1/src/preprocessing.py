"""
preprocessing.py — cleaning and merging for Model 1.

Design principle: this dataset (as inspected in validation.py) came back
clean — zero missing values, zero duplicate rows, zero duplicate business
keys, zero negative/invalid values, and perfect referential integrity
between Sales_History / SKU_Master / DC_Master. Every check below is still
implemented and enforced (not skipped), so the pipeline is safe to rerun
against a dirtier extract in future cycles. Where a check finds a problem,
the offending rows are logged (not silently dropped) and removed with an
explicit reason.
"""

from __future__ import annotations

from typing import Dict, Tuple

import pandas as pd

from utils import get_logger

logger = get_logger(__name__)


def clean_sales_history(sales: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, int]]:
    """Clean Sales_History.csv. Returns (clean_df, removal_reasons)."""
    df = sales.copy()
    removals: Dict[str, int] = {}
    start_n = len(df)

    # 1. Parse dates; drop rows with unparseable dates (document + count).
    df["Week_Start_Date"] = pd.to_datetime(df["Week_Start_Date"], errors="coerce")
    bad_dates = df["Week_Start_Date"].isna()
    if bad_dates.any():
        logger.warning(f"Dropping {bad_dates.sum()} rows with invalid Week_Start_Date")
        removals["invalid_date"] = int(bad_dates.sum())
        df = df[~bad_dates]

    # 2. Drop exact duplicate rows.
    dup_rows = df.duplicated()
    if dup_rows.any():
        logger.warning(f"Dropping {dup_rows.sum()} fully duplicate rows")
        removals["duplicate_row"] = int(dup_rows.sum())
        df = df[~dup_rows]

    # 3. Duplicate business key (SKU_ID, DC_ID, Week_Start_Date): keep the
    #    first occurrence, drop the rest — a true duplicate transaction
    #    should not double-count demand.
    dup_key = df.duplicated(subset=["SKU_ID", "DC_ID", "Week_Start_Date"])
    if dup_key.any():
        logger.warning(f"Dropping {dup_key.sum()} rows with duplicate (SKU_ID, DC_ID, Week) keys")
        removals["duplicate_business_key"] = int(dup_key.sum())
        df = df[~dup_key]

    # 4. Negative Units_Sold is not a valid demand observation for a
    #    forecasting target — drop and document (do not clip to 0, since
    #    that would fabricate a value that was never observed).
    neg_units = df["Units_Sold"] < 0
    if neg_units.any():
        logger.warning(f"Dropping {neg_units.sum()} rows with negative Units_Sold")
        removals["negative_units_sold"] = int(neg_units.sum())
        df = df[~neg_units]

    # 5. Negative Unit_Price is invalid.
    neg_price = df["Unit_Price"] < 0
    if neg_price.any():
        logger.warning(f"Dropping {neg_price.sum()} rows with negative Unit_Price")
        removals["negative_unit_price"] = int(neg_price.sum())
        df = df[~neg_price]

    # 6. Sell_Through_Rate must be a proportion in [0, 1].
    bad_pct = (df["Sell_Through_Rate"] < 0) | (df["Sell_Through_Rate"] > 1)
    if bad_pct.any():
        logger.warning(f"Dropping {bad_pct.sum()} rows with Sell_Through_Rate outside [0,1]")
        removals["invalid_sell_through"] = int(bad_pct.sum())
        df = df[~bad_pct]

    df = df.sort_values(["SKU_ID", "DC_ID", "Week_Start_Date"]).reset_index(drop=True)

    end_n = len(df)
    logger.info(f"clean_sales_history: {start_n} -> {end_n} rows ({start_n - end_n} removed)")
    return df, removals


def clean_sku_master(sku: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, int]]:
    df = sku.copy()
    removals: Dict[str, int] = {}
    start_n = len(df)

    df["Launch_Date"] = pd.to_datetime(df["Launch_Date"], errors="coerce")
    bad_launch = df["Launch_Date"].isna()
    if bad_launch.any():
        logger.warning(f"Dropping {bad_launch.sum()} SKU_Master rows with invalid Launch_Date")
        removals["invalid_launch_date"] = int(bad_launch.sum())
        df = df[~bad_launch]

    dup_sku = df.duplicated(subset=["SKU_ID"])
    if dup_sku.any():
        logger.warning(f"Dropping {dup_sku.sum()} duplicate SKU_Master rows (keep first)")
        removals["duplicate_sku_id"] = int(dup_sku.sum())
        df = df[~dup_sku]

    neg_price = df["Base_Price"] < 0
    if neg_price.any():
        logger.warning(f"Dropping {neg_price.sum()} SKU_Master rows with negative Base_Price")
        removals["negative_base_price"] = int(neg_price.sum())
        df = df[~neg_price]

    end_n = len(df)
    logger.info(f"clean_sku_master: {start_n} -> {end_n} rows")
    return df, removals


def clean_dc_master(dc: pd.DataFrame) -> Tuple[pd.DataFrame, Dict[str, int]]:
    df = dc.copy()
    removals: Dict[str, int] = {}
    start_n = len(df)

    dup_combo = df.duplicated(subset=["DC_ID", "SKU_ID"])
    if dup_combo.any():
        logger.warning(f"Dropping {dup_combo.sum()} duplicate DC_Master (DC_ID, SKU_ID) rows")
        removals["duplicate_dc_sku"] = int(dup_combo.sum())
        df = df[~dup_combo]

    bad_service = (df["Service_Level_Target"] < 0) | (df["Service_Level_Target"] > 1)
    if bad_service.any():
        logger.warning(f"Dropping {bad_service.sum()} DC_Master rows with invalid Service_Level_Target")
        removals["invalid_service_level"] = int(bad_service.sum())
        df = df[~bad_service]

    neg_lead = df["Lead_Time_Days"] < 0
    if neg_lead.any():
        logger.warning(f"Dropping {neg_lead.sum()} DC_Master rows with negative Lead_Time_Days")
        removals["negative_lead_time"] = int(neg_lead.sum())
        df = df[~neg_lead]

    end_n = len(df)
    logger.info(f"clean_dc_master: {start_n} -> {end_n} rows")
    return df, removals


def merge_datasets(
    sales_clean: pd.DataFrame, sku_clean: pd.DataFrame, dc_clean: pd.DataFrame
) -> pd.DataFrame:
    """Merge Sales_History + SKU_Master + DC_Master into the forecasting
    base table at SKU + DC + Week grain, validating row counts and keys
    at every step."""
    start_rows = len(sales_clean)
    start_keys = sales_clean.duplicated(subset=["SKU_ID", "DC_ID", "Week_Start_Date"]).sum()
    assert start_keys == 0, "Sales_History has duplicate business keys before merge"

    # SKU attributes (one row per SKU_ID -> safe many-to-one merge)
    merged = sales_clean.merge(
        sku_clean.drop_duplicates(subset=["SKU_ID"]),
        on="SKU_ID",
        how="left",
        validate="m:1",
    )
    unmatched_sku = merged["Style_Name"].isna().sum()
    if unmatched_sku:
        logger.warning(f"{unmatched_sku} sales rows have no matching SKU_Master attributes")

    # DC attributes are keyed by (DC_ID, SKU_ID) since Reorder/Safety-stock
    # parameters are SKU-specific per distribution center.
    dc_dedup = dc_clean.drop_duplicates(subset=["DC_ID", "SKU_ID"])
    merged = merged.merge(
        dc_dedup,
        on=["DC_ID", "SKU_ID"],
        how="left",
        validate="m:1",
        suffixes=("", "_dc"),
    )
    unmatched_dc = merged["DC_Name"].isna().sum()
    if unmatched_dc:
        logger.warning(f"{unmatched_dc} sales rows have no matching DC_Master attributes")

    end_rows = len(merged)
    end_keys = merged.duplicated(subset=["SKU_ID", "DC_ID", "Week_Start_Date"]).sum()

    logger.info(f"merge_datasets: rows {start_rows} -> {end_rows} (must be equal)")
    logger.info(f"merge_datasets: duplicate keys after merge = {end_keys} (must be 0)")

    assert end_rows == start_rows, "Row count changed during merge — merge introduced duplication"
    assert end_keys == 0, "Duplicate keys introduced during merge"

    return merged


def run_preprocessing(datasets: Dict[str, pd.DataFrame]) -> Tuple[pd.DataFrame, Dict[str, Dict[str, int]]]:
    sales_clean, sales_removals = clean_sales_history(datasets["sales"])
    sku_clean, sku_removals = clean_sku_master(datasets["sku"])
    dc_clean, dc_removals = clean_dc_master(datasets["dc"])

    merged = merge_datasets(sales_clean, sku_clean, dc_clean)

    removal_summary = {
        "sales_history": sales_removals,
        "sku_master": sku_removals,
        "dc_master": dc_removals,
    }
    return merged, removal_summary


if __name__ == "__main__":
    from data_loader import load_raw_datasets

    dsets = load_raw_datasets()
    merged_df, removals = run_preprocessing(dsets)
    print(merged_df.shape)
    print(removals)
