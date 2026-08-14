# Model 1 — Demand Forecasting (TrendWear P2)

XGBoost-based demand forecasting pipeline. Predicts `Units_Sold` at
**SKU + DC + Week** grain. This component only forecasts demand — it does
**not** make production, procurement, inventory, transportation, markdown,
or S&OP decisions. Those are later P2 components (Demand Review →
Consensus Demand → Model 2).

## ⚠️ Execution status in this delivery

This code was developed and tested end-to-end in a sandboxed environment
**without internet access**, where `xgboost` could not be installed
(`pip install xgboost` fails with "No matching distribution found" —
there is no reachable package index). Everything through baseline models
was actually executed against the real uploaded data (see
`outputs/baseline_comparison.csv`, `outputs/data_quality_report.txt`,
and the test log below). The XGBoost training/evaluation/forecast steps
are fully implemented and unit-tested for their surrounding logic, but
**were not executed** in this environment — `train.py` fails at
`import xgboost` with a clear, non-fabricated error, exactly as it would
on any machine without the package installed.

On a normal development machine with internet access, run:

```bash
pip install -r requirements.txt
python src/train.py
python src/evaluate.py
python src/forecast.py
```

and the full XGBoost pipeline (training, evaluation, forecast generation)
will run and produce real results. Nothing about the XGBoost portion of
this report should be read as "already executed" — only the data
inspection, cleaning, feature engineering, chronological split, and
baseline models below reflect actual runs.

## Actual results obtained (real data, this environment)

**Data quality** (full detail in `outputs/data_quality_report.txt`):
- Sales_History.csv: 31,462 rows, 0 missing values, 0 duplicate rows, 0
  duplicate (SKU, DC, Week) keys, 84 SKUs × 5 DCs, weeks
  2023-08-21 → 2026-08-03 (155 weeks), Units_Sold range 1–785 (never
  negative or zero), Revenue consistent with Units_Sold × Unit_Price to
  floating-point tolerance.
- SKU_Master.csv: 84 SKUs, 0 missing, 0 duplicate SKU_IDs. Status: 68
  Active / 9 End_of_Season / 7 Discontinued.
- DC_Master.csv: 300 rows (one per SKU × DC combination actually sold),
  0 missing, 0 duplicate (DC_ID, SKU_ID) keys.
- Referential integrity: every Sales_History SKU_ID and DC_ID resolves to
  a master record; every Sales/DC combination has a matching DC_Master
  attribute row. **No cleaning removals were necessary** — all
  cleaning/validation logic still runs and is unit-tested for future,
  dirtier data loads.

**Feature engineering:** 27,993 of 31,462 rows retained a full lag/rolling
history (3,469 rows dropped — the first few weeks of each of the 300
SKU/DC series, which cannot have 4/8/12-week rolling history yet). This
is expected and documented, not a data problem.

**Chronological split** (70/15/15 by week, not by row):
```
Training:   2023-11-13 -> 2025-10-06  (100 weeks, 17,323 rows)
Validation: 2025-10-13 -> 2026-03-02  (21 weeks,  4,802 rows)
Testing:    2026-03-09 -> 2026-08-03  (22 weeks,  5,868 rows)
```

**Baselines evaluated on the test period** (from
`outputs/baseline_comparison.csv`):

| Model            | MAE   | RMSE  | MAPE  | sMAPE | Coverage |
|------------------|-------|-------|-------|-------|----------|
| Moving Average(4w)| 13.33 | 23.70 | 19.70%| 17.71%| 100%     |
| Naive (Lag-1)     | 16.32 | 30.13 | 22.93%| 21.03%| 100%     |
| Seasonal Naive(52w)| 16.95| 30.11 | 24.10%| 21.75%| 79.1%    |

Seasonal Naive's coverage is below 100% because ~21% of test rows don't
have a full 52 weeks of prior history for that exact SKU/DC series — this
is reported rather than hidden or fabricated. XGBoost must be compared
against this same table (`train.py` appends an `XGBoost` row and
re-sorts by RMSE) — it is **not** assumed superior.

## Pipeline

```
Input CSVs -> Inspection -> Validation -> Cleaning -> Merge
  -> Feature Engineering -> Chronological Split -> Baselines
  -> XGBoost (early-stopped on validation) -> Evaluation
  -> Residual-based Bounds/Confidence (fit on validation)
  -> Forecast Generation (recursive, configurable horizon)
  -> Artifacts saved
```

### Leakage prevention (summary — full detail in `src/feature_engineering.py` docstring)

- All lag/rolling features are `.shift()`/`.rolling()` computed **per
  (SKU_ID, DC_ID)** group, sorted by date, so one series never sees
  another's history and no feature at week *t* uses information from
  week *t* or later.
- Current-week `Unit_Price`, `Sell_Through_Rate`, and `Revenue` are
  excluded from the feature matrix — only their **lagged** values
  (`Price_Lag_1`, `Sell_Through_Lag_1`, `Price_Change`) are used, since
  those are realized alongside/after the sale itself.
- The categorical encoder is fit on the **training split only**; unseen
  categories at val/test/forecast time map to a reserved "unknown" code.
- `demand_forecast_sample.csv` is loaded **only** to confirm the output
  schema (`data_loader.load_sample_forecast_schema`) — never merged into
  training data, and its values are never copied into the real forecast.
- Early stopping uses the **validation** set; the **test** set is only
  touched once, for final evaluation.

### Prediction bounds & confidence

XGBoost point predictions have no native interval. `Lower_Bound` /
`Upper_Bound` are computed from the **empirical distribution of
residuals** (`Actual - Predicted`) observed on the **validation set**,
bucketed by recent demand volume (`RollingMean_4w` quartiles) — see
`src/evaluate.py::compute_residual_quantiles`. This is not an arbitrary
±X% band.

`Forecast_Confidence = 1 - (that bucket's validation sMAPE / 100)`,
clipped to [0, 1] — a transparency score grounded in observed historical
accuracy for similarly-sized series, **not** a formal statistical
confidence interval. This limitation is stated explicitly here so it
isn't over-interpreted downstream.

## Project structure

```
model1/
├── src/
│   ├── data_loader.py        # loads the 3 real inputs + sample-schema reference
│   ├── validation.py         # data-quality report (never silently drops rows)
│   ├── preprocessing.py      # documented cleaning + merge, with validated row/key counts
│   ├── feature_engineering.py# leakage-safe lag/rolling/trend/seasonality/lifecycle/commercial features
│   ├── splitting.py          # chronological 70/15/15 split
│   ├── baselines.py          # Naive, Moving Average, Seasonal Naive
│   ├── train.py              # trains XGBoost, saves model + metadata
│   ├── evaluate.py           # metrics, residual-bound fitting, segment-level performance analysis
│   ├── forecast.py           # generates future forecasts in the P2 schema
│   └── utils.py              # config/logging/seed helpers
├── models/
│   ├── xgboost_model.json        # (created by train.py)
│   └── model_metadata.json       # (created by train.py)
├── outputs/
│   ├── data_quality_report.txt   # ✅ already generated
│   ├── baseline_comparison.csv   # ✅ already generated (baselines only until xgboost installed)
│   ├── model_metrics.csv         # (created by train.py)
│   ├── forecasts.csv             # (created by forecast.py)
│   └── forecast_evaluation.csv, performance_by_*.csv, high_error_cases.csv, weak_segments.json  # (created by evaluate.py)
├── config/
│   └── model_config.yaml     # all parameters — no hardcoded values in code
├── tests/
│   └── test_pipeline.py
├── requirements.txt
└── README.md   (this file)
```

## How to run

```bash
cd model1
pip install -r requirements.txt

# 1. Data quality report (also runnable standalone)
python src/validation.py

# 2. Train XGBoost (also runs baselines + saves model + metadata)
python src/train.py

# 3. Detailed evaluation (segment-level performance, high-error cases)
python src/evaluate.py

# 4. Generate future forecasts
python src/forecast.py

# 5. Run tests
python -m pytest tests/ -v
```

Outputs land in `outputs/`; the trained model lands in `models/`.

## Configuration (`config/model_config.yaml`)

Every tunable value — split fractions, lag/rolling windows, XGBoost
hyperparameters, forecast horizon, bounds quantiles — lives here, not
hardcoded in source. Re-running `train.py`/`forecast.py` with the same
config and `random_seed: 42` reproduces the same split boundaries,
encoder mappings, and (for XGBoost, given the same library versions) the
same model.

## Forecast horizon

`forecast.horizon_weeks` in the config (default 4) is applied relative to
the week **after** the last observed week in `Sales_History.csv` — never
a hardcoded date. Increase it to forecast further out.

Forecasting is **recursive**: week 1 of the horizon uses real observed
history for its lag/rolling features; each subsequent week's own
prediction feeds into the next week's `Lag_1`/rolling inputs. This is a
standard approach for multi-step tree-based forecasting, but it means
uncertainty compounds across the horizon — reflected in the
volume-bucketed bounds, though those bounds were only calibrated on
one-step-ahead validation residuals, so the true uncertainty of week 3–4
forecasts is understated. This is a known limitation, stated here rather
than hidden.

## Known limitations

1. **XGBoost not executed in the delivery sandbox** — see status note
   above. Baselines, feature engineering, and split logic were executed
   for real; XGBoost training/evaluation/forecast must be run by the
   user with `pip install xgboost`.
2. Seasonal Naive baseline has only 79% coverage on the test set (some
   SKU/DC series don't yet have 52 weeks of prior history).
3. Multi-step recursive forecasting compounds error/uncertainty across
   the horizon; bounds are calibrated on one-step residuals only.
4. `demand_forecast_sample.csv` is version `0.1.0-sample-demo` /
   `XGBoost_Regressor_SAMPLE` — a schema reference, not a benchmark to
   match numerically. The real model is versioned `1.0.0` /
   `XGBoost_Regressor`.
5. This component intentionally stops at `Forecast_Units` — it does not
   and must not decide production, procurement, inventory, transport, or
   markdown. Those belong to Model 2 / the S&OP layer per P2_REFERENCE.md.
