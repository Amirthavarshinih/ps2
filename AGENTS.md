# AGENTS.md — Agent Guidelines & System Rules for TrendWear P2

## 1. Project Overview & Source of Truth
- **Source of Truth**: `P2_REFERENCE.md` strictly defines the business logic, data models, S&OP workflows, and integration contracts.
- **Goal**: Integrated Sales & Operations Planning (S&OP) Decision-Support System for TrendWear Apparel (6-week fast fashion launch cycles).

## 2. Fixed Technology Stack (NON-NEGOTIABLE)
- **Frontend**: React (JavaScript), Normal CSS only, Axios.
  - ❌ NO Tailwind CSS
  - ❌ NO Bootstrap
  - ❌ NO Material UI
  - ❌ NO TypeScript
- **Backend**: Node.js + Express (JavaScript).
- **Database**: Supabase PostgreSQL (`database/schema.sql`).
- **Authentication**: Simple demo frontend login only (`admin` / `admin123`).
  - ❌ NO Supabase Auth
  - ❌ NO JWT
  - ❌ NO LDAP / SSO / OAuth

## 3. Architecture & Planning Flow
```
Model 1 (XGBoost - Forecast)
        ↓
   Demand Review (Sales/Merchandising Adjustment)
        ↓
   Consensus Demand
        ↓
Model 2 (MILP - PuLP + HiGHS Optimization)
        ↓
   Markdown Engine + What-if Scenario Engine
        ↓
   5-Team S&OP Collaboration (Sales, Prod, Inv, Proc, Log)
        ↓
   Consensus Plan → Plan Lock
```
> **CRITICAL RULE**: Never connect raw Model 1 forecasts directly to production planning. Consensus Demand is the mandatory intermediate stage.

## 4. Model Boundaries
- **Model 1 (XGBoost)**: Developed separately using Claude. Do NOT write fake ML algorithms or overwrite Model 1 code. Prepare contracts for `Forecast_ID`, `SKU_ID`, `DC_ID`, `Forecast_Week`, `Forecast_Units`, `Lower_Bound`, `Upper_Bound`, `Forecast_Confidence`, `Model_Name`, `Model_Version`, `Generated_At`.
- **Model 2 (MILP + PuLP + HiGHS)**: Developed separately. Consumes Consensus Demand, BOM, Inventory, Capacities, Costs and outputs Production Plan, Procurement Plan, Inventory Plan, Transportation Plan, Unmet Demand, Solver Status, Total Cost.

## 5. Development Guidelines
- Always maintain empty/loading UI states when ML outputs are unavailable.
- Do NOT generate fake ML or optimization results.
- Keep components clean, modular, and standard-compliant.
