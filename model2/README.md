# Model 2 — MILP Supply Chain Optimization Interface

## Overview
Model 2 uses Mixed Integer Linear Programming (MILP) via **PuLP** and the **HiGHS** solver to generate a feasible, cost-optimized S&OP plan.

> **Note**: Model 2 is being developed separately. Do NOT implement fake optimization or heuristics.

## Input Contract
Model 2 consumes:
1. **Consensus Demand** (from Demand Review)
2. **Inventory** (On hand + In transit)
3. **BOM** (Bill of Materials per SKU)
4. **Cost Master** (Production, Holding, Stockout costs)
5. **Material Master** (MOQ, Lead Times, Supplier stock)
6. **Plant Master & Production Capacity** (Weekly line limits)
7. **Transportation** (Lead time & transit capacity)

## Output Contract
Model 2 produces:
- Production Plan (SKU, Plant, Week, Units)
- Procurement Plan (Material, Supplier, Order Week, Arrival Week, Quantity)
- Inventory Plan (SKU, DC, Week, Projected Stock, Holding Cost)
- Transportation Plan (SKU, Plant, DC, Week, Shipped Units)
- Unmet Demand & Bottleneck Identification
- Solver Status (Optimal / Infeasible) & Total Cost
