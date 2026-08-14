"""
data_loader.py — loads the three Model 1 input datasets.

Only these are treated as real inputs:
    Sales_History.csv
    SKU_Master.csv
    DC_Master.csv

demand_forecast_sample.csv is loaded separately, ONLY to confirm the
expected output schema (see forecast.py). It is never merged into the
training data.
"""

from __future__ import annotations

from pathlib import Path
from typing import Dict

import pandas as pd

from utils import PROJECT_ROOT, get_logger, load_config

logger = get_logger(__name__)


def _resolve(path_str: str) -> Path:
    p = Path(path_str)
    if not p.is_absolute():
        p = PROJECT_ROOT / p
    return p


def load_raw_datasets(config: Dict | None = None) -> Dict[str, pd.DataFrame]:
    """Load Sales_History, SKU_Master, DC_Master exactly as they appear on
    disk (no cleaning/merging yet). Returns a dict of raw DataFrames."""
    if config is None:
        config = load_config()

    paths = config["data"]

    sales_path = _resolve(paths["sales_history"])
    sku_path = _resolve(paths["sku_master"])
    dc_path = _resolve(paths["dc_master"])

    for p in (sales_path, sku_path, dc_path):
        if not p.exists():
            raise FileNotFoundError(f"Required input file not found: {p}")

    logger.info(f"Loading Sales_History from {sales_path}")
    sales = pd.read_csv(sales_path)

    logger.info(f"Loading SKU_Master from {sku_path}")
    sku = pd.read_csv(sku_path)

    logger.info(f"Loading DC_Master from {dc_path}")
    dc = pd.read_csv(dc_path)

    logger.info(
        f"Loaded raw shapes -> Sales_History: {sales.shape}, "
        f"SKU_Master: {sku.shape}, DC_Master: {dc.shape}"
    )

    return {"sales": sales, "sku": sku, "dc": dc}


def load_sample_forecast_schema(config: Dict | None = None) -> pd.DataFrame:
    """Load demand_forecast_sample.csv for SCHEMA REFERENCE ONLY.

    This file must never be used as training data and its forecast values
    must never be copied into real output. We only read its column names
    and dtypes here.
    """
    if config is None:
        config = load_config()
    path = _resolve(config["data"]["sample_forecast"])
    if not path.exists():
        raise FileNotFoundError(f"Sample forecast file not found: {path}")
    sample = pd.read_csv(path, nrows=50)
    logger.info(
        "Loaded demand_forecast_sample.csv for SCHEMA REFERENCE ONLY "
        f"(columns: {list(sample.columns)})"
    )
    return sample


if __name__ == "__main__":
    dsets = load_raw_datasets()
    for name, df in dsets.items():
        print(f"\n=== {name} ===")
        print(df.head())
        print(df.dtypes)
