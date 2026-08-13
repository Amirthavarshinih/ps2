# TrendWear Apparel — P2 Integrated S&OP

## Complete Project Documentation & Technical Reference

---

# 1. Project Overview

### Project

**Integrated Sales & Operations Planning (S&OP) Decision-Support System for TrendWear Apparel**

### Problem Statement

TrendWear Apparel launches a new product line every **6 weeks**. This creates a highly dynamic supply-chain environment where demand changes rapidly while production, procurement, inventory and logistics have physical constraints.

The system must solve the problem of synchronizing:

- Demand
- Sales/Merchandising
- Production
- Inventory
- Procurement
- Logistics
- Capacity
- Fabric availability
- Fabric lead time
- Transportation
- Markdown decisions

The major business problems are:

1. Overproduction of slow-moving products.
2. Stock-outs of fast-moving products.
3. Fabric procurement lead times of approximately **4–6 weeks**.
4. Limited plant capacity.
5. Transportation capacity and lead-time constraints.
6. Different teams having different demand/supply assumptions.
7. Manual S&OP processes making synchronization difficult.

---

# 2. Core Idea

The project is **not simply a demand forecasting system**.

The core idea is:

> **Build an integrated decision-support system that converts demand forecasts into a feasible, cross-functional S&OP plan.**

The overall flow is:

```
Historical + Master Data
        ↓
Demand Forecasting
        ↓
Demand Review
        ↓
Consensus Demand
        ↓
Supply / Capacity / Inventory Review
        ↓
Demand-Supply Reconciliation
        ↓
Material / Fabric Requirement
        ↓
Procurement Optimization
        ↓
Production + Inventory + Logistics Plan
        ↓
Markdown Decision
        ↓
What-if Scenarios
        ↓
5-Function S&OP Collaboration
        ↓
Consensus Plan
        ↓
Plan Lock
        ↓
Next Rolling S&OP Cycle
```

This is the central architecture of the project.

---

# 3. Important Concept: Forecast ≠ Production Plan

This distinction should be maintained throughout the project.

### Model 1 answers:

> **"How much will customers demand?"**

Example:

```
SKU = DRESS-101
DC = DC-CHN
Week = 2026-09-07

Forecast Demand = 1,250 units
```

This does **not** mean:

```
Produce 1,250
```

because we still need to consider:

- Existing inventory
- In-transit inventory
- Safety stock
- Plant capacity
- Fabric availability
- Fabric lead time
- MOQ
- Transportation capacity
- Cost

The forecast becomes an **input to the S&OP decision process**, not the final decision.

---

# 4. Complete Dataset Architecture

The project uses separate datasets because each represents a different part of the supply chain.

## 4.1 Model 1 Datasets

### `Sales_History.csv`

| ColumnMeaning       |                                        |
| ------------------- | -------------------------------------- |
| Record\_ID          | Unique sales record                    |
| SKU\_ID             | Product identifier                     |
| Week\_Start\_Date   | Sales week                             |
| DC\_ID              | Distribution center                    |
| Units\_Sold         | Actual units sold                      |
| Unit\_Price         | Selling price                          |
| Revenue             | Sales revenue                          |
| Sell\_Through\_Rate | Percentage of available inventory sold |

Primary purpose:

> Historical demand signal.

---

### `SKU_Master.csv`

| Column        | Meaning              |
| ------------- | -------------------- |
| SKU\_ID       | Product ID           |
| Style\_Name   | Product/style        |
| Category      | Main category        |
| Sub\_Category | Product sub-category |
| Fabric\_Type  | Fabric used          |
| Color         | Product color        |
| Size          | Product size         |
| Season        | Season               |
| Launch\_Date  | Product launch date  |
| Base\_Price   | Normal price         |
| Status        | Product status       |

Purpose:

> Product characteristics and lifecycle information.

---

### `DC_Master.csv`

| Column                 | Meaning                |
| ---------------------- | ---------------------- |
| DC\_ID                 | Distribution center    |
| DC\_Name               | DC name                |
| SKU\_ID                | SKU handled            |
| Primary\_Plant\_ID     | Main supplying plant   |
| Reorder\_Point\_Units  | Reorder threshold      |
| Safety\_Stock\_Units   | Minimum desired stock  |
| Service\_Level\_Target | Target service level   |
| Lead\_Time\_Days       | Distribution lead time |

These datasets support the demand forecasting process.

---

# 5. Model 2 / S&OP Datasets

## `Consensus_Demand.csv`

This is one of the **most important files**.

It represents the demand that the business has agreed to plan against after demand review.

Conceptually:

```
ML Forecast
     +
Business Adjustment
     ↓
Consensus Demand
```

Example:

```
ML Forecast              = 10,000
Sales Adjustment         = +1,000
Consensus Demand         = 11,000
```

The ML forecast is preserved rather than overwritten.

---

## `Plant_Master.csv`

Contains:

- Plant ID
- Location
- Specialization
- Category capability
- Skill/capability information

Purpose:

> Prevent production allocation to an unsuitable plant.

---

## `Production_Capacity.csv`

Contains plant-level weekly capacity.

Important fields include:

```
Plant_ID
Production_Line_ID
Week_Start_Date
Planned_Capacity_Units
Utilized_Capacity_Units
Capacity_Utilization_Pct
```

Purpose:

> Determine how much each plant can actually produce.

---

# 6. BOM and Material Planning

## `BOM.csv`

Bill of Materials connects:

```
SKU
 ↓
Material
 ↓
Quantity Required Per Unit
```

Example:

```
DRESS-101
    ↓
Cotton Fabric
    ↓
2.5 meters/unit
```

If production is:

```
8,000 units
```

then:

```
8,000 × 2.5
= 20,000 meters
```

of fabric are required.

This is the bridge between:

**Production Planning → Material Planning → Procurement.**

---

# 7. Material Master

Contains information such as:

- Material ID
- Material name
- Supplier
- MOQ/MCQ
- Lead time
- Cost
- Availability

This allows the optimizer to determine:

```
How much material?
When to order?
Will it arrive on time?
Does MOQ apply?
```

---

# 8. Inventory Dataset

Important fields:

```
On_Hand_Units
In_Transit_Units
Min_Threshold
Max_Threshold
Stock_Status
```

Available inventory is calculated as:

```
Available Inventory
=
On Hand + In Transit
```

Example:

```
Demand       = 10,000
On Hand      = 3,000
In Transit   = 1,000

Available    = 4,000
```

Therefore the system should **not automatically produce 10,000 units**.

---

# 9. Transportation Dataset

Transportation represents the physical movement of goods.

Important information:

```
Plant_ID
DC_ID
Mode
Distance
Transit_Lead_Time
Shipment_Cost
Units_Shipped
On_Time_Flag
```

The optimizer must ensure:

```
Shipment ≤ Transportation Capacity
```

and account for transportation lead time.

---

# 10. Markdown History

Historical markdown information can include:

```
Original_Price
Markdown_Pct
Markdown_Price
Units_Sold
Sell_Through_Rate
Revenue
Weeks_Remaining
```

Purpose:

> Understand how previous price reductions affected demand.



---

# 11. Data Cleaning Pipeline

Before any model is run:

```
Raw Data
   ↓
Validation
   ↓
Cleaning
   ↓
Quality Report
   ↓
Feature Engineering
```

We check:

- Missing values
- Duplicate records
- Invalid dates
- Negative sales
- Invalid prices
- Invalid percentages
- Invalid SKU IDs
- Invalid plant IDs
- Invalid DC IDs
- Invalid material IDs

Bad data should not simply be deleted without documentation.

---

# 12. Model 1 — Demand Forecasting

## Objective

Model 1 answers:

> **How much demand should we expect?**

### Algorithm

**XGBoost Regressor**

### Target

```
Units_Sold
```

### Forecast grain

```
SKU + DC + Week
```



---

# 13. Model 1 Features

The model does not depend only on historical sales.

## Historical features

```
Lag_1
Lag_2
Lag_3
Lag_4
```

## Rolling features

```
4-week average
8-week average
12-week average
```

## Trend

```
Recent Growth
Demand Change
```

## Seasonality

```
Month
Week
Week of Year
Quarter
Season
```

## Product lifecycle

```
Product Age
Weeks Since Launch
```

## Commercial signals

```
Price
Price Change
Sell-through
```

## Product attributes

```
Category
Sub-category
Fabric
Color
Size
Season
```

All features must represent information that would actually be available at forecasting time to avoid leakage.

---

# 14. Model 1 Training and Testing

Because the data is time-series data, we **do not randomly shuffle it**.

Recommended split:

```
70% → Training
15% → Validation
15% → Testing
```

The test period represents future observations unseen during training.

Baselines:

```
Naive Forecast
Moving Average
Seasonal Naive
```

Metrics:

```
MAE
RMSE
MAPE / sMAPE
```

XGBoost should only be declared superior if the actual test metrics demonstrate it.

---

# 15. Model 1 Output

The essential output is:

```
Forecast_ID
SKU_ID
DC_ID
Forecast_Week
Forecast_Units
```

Our current forecast format also supports:

```
Lower_Bound
Upper_Bound
Forecast_Confidence
Model_Name
Model_Version
Generated_At
```

Example:

```
SKU_ID       = TSHIRT-101
DC_ID        = DC-CHN
Forecast_Week = 2026-08-17
Forecast_Units = 349
```

Meaning:

> Expected demand is approximately 349 units.

Again:

**Forecast ≠ Production.**

---

# 16. Demand Review

After Model 1:

```
ML Forecast
     ↓
Business Review
```

Example:

```
ML Forecast = 10,000
Sales Campaign Adjustment = +1,000

Consensus Demand = 11,000
```

We preserve:

```
Forecast_Units
Business_Adjustment_Units
Consensus_Demand_Units
```

This is important because S&OP combines **data-driven forecasting with business knowledge**.

---

# 17. Supply Review

The supply side evaluates:

```
Plant Capacity
Inventory
Safety Stock
Fabric Availability
Fabric Lead Time
Transportation Capacity
Transportation Lead Time
```

For every SKU/week, we consider:

```
Demand
Opening Inventory
In-Transit Inventory
Required Production
Available Capacity
Material Requirement
Material Availability
Transportation Feasibility
```



---

# 18. Model 2 — S&OP Optimization

## Important

Model 2 is **not another machine-learning model**.

It is:

> **MILP — Mixed Integer Linear Programming**

using:

```
PuLP
+
HiGHS
```

### Model 2 question

> **Given consensus demand and all supply-chain constraints, what is the best feasible plan?**



---

# 19. Model 2 Inputs

The optimizer consumes:

```
Consensus Demand
Inventory
Safety Stock
Plant Capacity
Plant Specialization
BOM
Fabric Availability
MOQ / MCQ
Fabric Lead Time
Transportation Capacity
Transportation Lead Time
Production Cost
Material Cost
Inventory Cost
Transportation Cost
Stock-out Cost
```

---

# 20. Model 2 Decisions

The optimizer determines:

### Production

```
How much?
At which plant?
Which week?
```

### Inventory

```
How much inventory should remain?
```

### Procurement

```
How much fabric?
When should it be ordered?
```

### Transportation

```
How much?
Which plant → which DC?
When?
```



---

# 21. Model 2 Constraints

This is one of the strongest technical parts of the project.

## Capacity

```
Production ≤ Plant Capacity
```

## Plant specialization

A plant cannot produce a SKU it is not capable of producing.

## Inventory balance

```
Opening Inventory
+ Production
+ Incoming Shipment
- Demand
=
Closing Inventory
```

## Safety stock

Maintain required safety stock where feasible.

## Material availability

Production cannot consume unavailable material.

## MOQ

Supplier minimum order quantities must be respected.

## Lead time

Material ordered today cannot arrive immediately.

## Transportation capacity

```
Shipment ≤ Transport Capacity
```

## Transportation lead time

Goods require time to move from plant to DC.



---

# 22. Unmet Demand

The system must **not fake 100% fulfillment**.

Example:

```
Demand = 100,000
Maximum feasible supply = 70,000
```

Then:

```
Unmet Demand = 30,000
```

The system should identify the reason, such as:

```
Plant Capacity
Fabric Shortage
Fabric Lead Time
MOQ
Transportation Capacity
Inventory Constraint
```

This makes the system an **exception-driven planning tool** rather than simply generating a number.

---

# 23. Markdown Decision Engine

Markdown is a separate decision component.

It answers:

> **Which products should receive a price reduction, by how much, and when should it start?**

Inputs include:

```
Sell-through
Inventory
Forecast Demand
Inventory Coverage
Season Remaining
Product Lifecycle
Current Price
Historical Markdown Response
```



---

# 24. Markdown Logic

First calculate:

```
Inventory Coverage
=
Current Inventory / Weekly Forecast Demand
```

Example:

```
Inventory = 8,200
Weekly Forecast = 1,000

Coverage = 8.2 weeks
```

If:

```
Season Remaining = 5 weeks
```

then inventory is likely excessive.

---

# 25. Markdown Scenario Evaluation

Instead of automatically applying a fixed discount, evaluate scenarios:

```
0%
5%
10%
15%
20%
25%
30%
```

For each scenario estimate:

```
Expected Demand
Expected Units Sold
Expected Revenue
Expected Margin
Expected Ending Inventory
```

Then choose the best business trade-off.

The output must provide:

```
Markdown Recommendation
Markdown Percentage
Final Selling Price
Start Date
Reason
```



---

# 26. Example Markdown Output

Suppose:

```
Current Price = ₹2,000
Inventory = 8,200
Sell-through = 24%
Season Remaining = 5 weeks
```

The engine may determine:

```
Markdown = 20%

New Price = ₹1,600

Start Date = 15-Nov-2026
```

Reason:

```
Low sell-through
+
Excess inventory
+
Short remaining season
```

This is much better than simply displaying:

```
"Markdown Required"
```

because the business receives an **actionable recommendation**.

---

# 27. What-If Scenario Engine

The system should allow planners to test scenarios without changing the baseline plan.

Examples:

### Scenario 1 — Demand Increase

```
Demand +20%
```

### Scenario 2 — Capacity Reduction

```
Plant Capacity -10%
```

### Scenario 3 — Lead-Time Increase

```
Fabric Lead Time +2 weeks
```

### Scenario 4 — Inventory Change

```
Opening Inventory -20%
```

### Scenario 5 — Markdown Scenario

```
Markdown = 20%
```

Then compare:

```
Production
Procurement
Inventory
Unmet Demand
Cost
Capacity Utilization
```

Baseline vs scenario.



---

# 28. Five-Team S&OP Collaboration

The system contains five functions:

```
1. Sales / Merchandising
2. Production
3. Inventory
4. Procurement
5. Logistics
```

The important concept:

> They are **not working on five independent plans**.

They collaborate around the **same S&OP plan**.

Each team can:

```
Review
Comment
Identify Constraint
Approve
Request Revision
Reject
```



---

# 29. Example Team Interaction

### Sales

> Demand increased by 500 units because of a campaign.

### Production

> Plant A does not have enough capacity.

### Inventory

> DC01 already has 2,000 units.

### Procurement

> Cotton fabric has a 5-week lead time and current stock is insufficient.

### Logistics

> Transportation capacity is sufficient.

The key is that everyone sees the **same data, constraints and proposed plan**.

---

# 30. Approval Workflow

The S&OP workflow is:

```
DRAFT
  ↓
DEMAND REVIEW
  ↓
SUPPLY REVIEW
  ↓
RECONCILIATION
  ↓
SCENARIO ANALYSIS
  ↓
TEAM REVIEW
  ↓
REVISION / APPROVAL
  ↓
CONSENSUS
  ↓
PLAN LOCK
```

Each function has its own approval state:

```
Sales_Approved
Production_Approved
Inventory_Approved
Procurement_Approved
Logistics_Approved
```

Only when all required functions approve:

```
CONSENSUS_APPROVED
```

If one team requests revision:

```
UNDER_REVISION
```

and the plan can be recalculated.

---

# 31. Why S&OP Is Needed If We Already Have an Optimizer

This is an important mentor question.

### Answer:

> **The optimizer provides a mathematically feasible recommendation; S&OP is the business decision-making process.**

Example:

Optimizer recommends:

```
Produce 20,000 units at Plant B.
```

But Production may say:

> Plant B is already committed to another product launch.

Procurement may say:

> Required fabric cannot arrive in time.

Sales may say:

> A campaign will increase demand.

Therefore:

```
Optimization
      ↓
Proposed Plan
      ↓
Cross-functional Review
      ↓
Revision
      ↓
Consensus Plan
```

Optimization and S&OP are complementary, not interchangeable.

---

# 32. Plan Lock

Once all five functions agree:

```
Sales ✓
Production ✓
Inventory ✓
Procurement ✓
Logistics ✓
```

the plan becomes:

```
CONSENSUS PLAN
```

and then:

```
PLAN LOCK
```

We should preserve versions instead of overwriting them:

```
SOP-2026-08-V1
SOP-2026-08-V2
SOP-2026-08-V3
```

This provides traceability.

---

# 33. Rolling Monthly S&OP

The process repeats.

```
New Sales Data
      ↓
Updated Forecast
      ↓
Demand Review
      ↓
Supply Review
      ↓
Optimization
      ↓
Markdown
      ↓
Team Review
      ↓
Consensus
      ↓
Plan Lock
      ↓
Next Month
```

This creates the required **rolling S&OP cycle**.

---

# 34. Technical Architecture

The intended application architecture is:

```
                 FRONTEND
              React Dashboard
                    │
                    ↓
               Express API
                    │
       ┌────────────┼────────────┐
       ↓            ↓            ↓
    Model 1       Model 2      Markdown
   XGBoost         MILP         Engine
       │            │            │
       └────────────┼────────────┘
                    ↓
                PostgreSQL
                    │
                    ↓
              S&OP Workspace
                    │
       ┌────────────┼────────────┐
       ↓            ↓            ↓
     Sales      Production    Inventory
       ↓            ↓            ↓
  Procurement    Logistics
       └────────────┼────────────┘
                    ↓
             Consensus Plan
                    ↓
                Plan Lock
```

The components remain modular so Model 1, Model 2, markdown and scenario analysis can be developed and tested independently before integration.

---

# 35. Three Intelligence Components

There are **three main intelligence components**, but only one is a traditional ML model.

| Component       | Technology                              | Purpose                   |
| --------------- | --------------------------------------- | ------------------------- |
| Model 1         | XGBoost                                 | Demand forecasting        |
| Model 2         | MILP + PuLP + HiGHS                     | Supply-chain optimization |
| Markdown Engine | Rule + scenario evaluation/optimization | Markdown recommendation   |

### Model 1

> What will customers demand?

### Model 2

> What is the best feasible supply-chain plan?

### Markdown Engine

> What markdown percentage, price and start date should we use?

This distinction is important when explaining the project technically.

---

# 36. Actual Data Flow

This is the **most important diagram for implementation**:

```
                  ┌─────────────────┐
                  │ Sales History   │
                  └────────┬────────┘
                           │
                  ┌────────▼────────┐
                  │ SKU / DC Master │
                  └────────┬────────┘
                           │
                           ▼
                ┌─────────────────────┐
                │ MODEL 1             │
                │ XGBoost             │
                │ Demand Forecast     │
                └──────────┬──────────┘
                           │
                           ▼
                  Forecast_Units
                           │
                           ▼
                ┌─────────────────────┐
                │ Demand Review       │
                │ Sales/Merchandising │
                └──────────┬──────────┘
                           │
                           ▼
                Consensus_Demand
                           │
          ┌────────────────┼────────────────┐
          │                │                │
          ▼                ▼                ▼
      Inventory        Capacity          BOM
          │                │                │
          ▼                ▼                ▼
      Materials       Production       Material
      / MOQ           Capacity         Requirement
          │                │                │
          └────────────────┼────────────────┘
                           │
                           ▼
                ┌─────────────────────┐
                │ MODEL 2             │
                │ MILP + PuLP/HiGHS   │
                └──────────┬──────────┘
                           │
             ┌─────────────┼──────────────┐
             ▼             ▼              ▼
        Production    Procurement     Logistics
             │             │              │
             └─────────────┼──────────────┘
                           ▼
                    S&OP Plan
                           │
              ┌────────────┴────────────┐
              ▼                         ▼
       Markdown Engine             What-if Engine
              │                         │
              └────────────┬────────────┘
                           ▼
                  5-Team S&OP Review
                           │
                           ▼
                    Consensus Plan
                           │
                           ▼
                       Plan Lock
```

---

# 37. Current Implementation Status

Based on the implementation work we have done so far:

### Model 1

```
☑ Sales History
☑ SKU Master
☑ DC Master
☑ Data cleaning
☑ Feature engineering
☑ Lag features
☑ Rolling features
☑ Seasonality
☑ Price
☑ Sell-through
☑ XGBoost
☑ Time-series validation
☑ Evaluation
☑ Forecast output
☑ Confidence/lower/upper forecast fields
```

Your current sample forecast structure contains:

```
Forecast_ID
SKU_ID
DC_ID
Forecast_Week
Forecast_Units
Lower_Bound
Upper_Bound
Forecast_Confidence
Model_Name
Model_Version
Generated_At
```

However, remember that a file labeled:

```
XGBoost_Regressor_SAMPLE
0.1.0-sample-demo
```

is a **sample forecast**, not the final production Model 1 artifact.

---

# 38. Current Model 2 Status

Your project already contains the real-data structure:

```
data/
├── model1/
│   ├── Sales_History.csv
│   ├── SKU_Master.csv
│   ├── DC_Master.csv
│   └── demand_forecast_sample.csv
│
└── model2/
    ├── Consensus_Demand.csv
    ├── BOM.csv
    ├── Cost_Master.csv
    ├── Inventory.csv
    ├── Markdown_History.csv
    ├── Material_Master.csv
    ├── Plant_Master.csv
    ├── Production_Capacity.csv
    └── Transportation.csv
```

The Model 2 optimizer has successfully executed with:

```
PuLP
+
HiGHS
```

and produced:

```
optimized_sop_plan.csv
material_procurement_plan.csv
```

with:

```
Status: Optimal
Feasible: True
```

### Important

`synthetic_fixture.py` is **not the final dataset**.

It is only a small test fixture used to verify the MILP optimizer.

The real Model 2 pipeline should use the actual CSV datasets.

---

# 39. Model 1 → Model 2 Integration

This is the correct integration:

```
Sales History
      ↓
Model 1
      ↓
Forecast
      ↓
Demand Review
      ↓
Consensus Demand
      ↓
Model 2
```

**Not:**

```
Model 1
   ↓
Model 2
```

directly.

The S&OP business-review layer exists between them.

---

# 40. Complete Example

Consider:

```
SKU = DRESS-101
```

Model 1 predicts:

```
Demand = 10,000
```

Sales knows about a campaign:

```
Adjustment = +1,000
```

Therefore:

```
Consensus Demand = 11,000
```

Inventory:

```
On Hand = 3,000
In Transit = 1,000

Available = 4,000
```

The optimizer now evaluates:

```
Remaining Demand
Plant Capacity
Safety Stock
Fabric Availability
BOM
MOQ
Lead Time
Transportation
Cost
```

Suppose it determines:

```
Production = 7,500
```

BOM:

```
2 meters/unit
```

Material requirement:

```
7,500 × 2
= 15,000 meters
```

Supplier MOQ:

```
10,000 meters
```

The optimizer therefore determines a feasible procurement quantity and order timing while considering lead time.

Meanwhile another SKU has:

```
Inventory = 8,000
Weekly Demand = 800
Season Remaining = 5 weeks
```

Inventory coverage:

```
8,000 / 800
= 10 weeks
```

Since only 5 weeks remain, markdown risk is identified.

The markdown engine evaluates discount scenarios and may produce:

```
Markdown = 20%
Current Price = ₹2,000
New Price = ₹1,600
Start Date = [calculated recommendation]
```

Finally:

```
Sales ✓
Production ✓
Inventory ✓
Procurement ✓
Logistics ✓
```

Then:

```
Consensus Plan
      ↓
Plan Lock
```

This example demonstrates the entire P2 chain.

---

# 41. Final Project Definition

The project can therefore be summarized as:

> **An integrated S&OP decision-support platform that forecasts demand using XGBoost, converts reviewed forecasts into consensus demand, optimizes production/procurement/inventory/logistics using MILP, recommends markdown percentage/price/timing using demand and inventory signals, supports what-if analysis, and enables Sales, Production, Inventory, Procurement and Logistics to collaboratively approve and lock a common S&OP plan.**