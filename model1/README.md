# Model 1 — Demand Forecasting Integration Interface

## Overview
Model 1 uses XGBoost to forecast customer demand at the **SKU + DC + Week** level.

> **Note**: Model 1 is being developed separately using Claude. Do NOT create fake or synthetic algorithms here.

## Data Contract

Model 1 produces output matching this exact schema:

```json
{
  "Forecast_ID": "FC-2026-W34-001",
  "SKU_ID": "DRESS-101",
  "DC_ID": "DC-CHN",
  "Forecast_Week": "2026-08-17",
  "Forecast_Units": 1250,
  "Lower_Bound": 1100,
  "Upper_Bound": 1400,
  "Forecast_Confidence": 0.92,
  "Model_Name": "XGBoost_Regressor",
  "Model_Version": "1.0.0",
  "Generated_At": "2026-08-13T20:00:00Z"
}
```

## Mandatory Flow Rule
```
Model 1 Forecast -> Demand Review -> Consensus Demand -> Model 2
```
Raw Model 1 forecasts must **never** be passed directly into production planning.
