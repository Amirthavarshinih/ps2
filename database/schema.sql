-- =============================================================================
-- TrendWear Apparel P2 — Supabase PostgreSQL Database Schema
-- Source of Truth: P2_REFERENCE.md
-- =============================================================================

-- Drop tables if exists for clean initialization
DROP TABLE IF EXISTS sop_comments CASCADE;
DROP TABLE IF EXISTS sop_approvals CASCADE;
DROP TABLE IF EXISTS scenario_results CASCADE;
DROP TABLE IF EXISTS scenarios CASCADE;
DROP TABLE IF EXISTS markdown_recommendations CASCADE;
DROP TABLE IF EXISTS markdown_history CASCADE;
DROP TABLE IF EXISTS transportation_plan CASCADE;
DROP TABLE IF EXISTS inventory_plan CASCADE;
DROP TABLE IF EXISTS procurement_plan CASCADE;
DROP TABLE IF EXISTS production_plan CASCADE;
DROP TABLE IF EXISTS sop_plans CASCADE;
DROP TABLE IF EXISTS consensus_demand CASCADE;
DROP TABLE IF EXISTS demand_reviews CASCADE;
DROP TABLE IF EXISTS forecasts CASCADE;
DROP TABLE IF EXISTS transportation CASCADE;
DROP TABLE IF EXISTS inventory CASCADE;
DROP TABLE IF EXISTS sales_history CASCADE;
DROP TABLE IF EXISTS production_capacity CASCADE;
DROP TABLE IF EXISTS cost_master CASCADE;
DROP TABLE IF EXISTS bom CASCADE;
DROP TABLE IF EXISTS material_master CASCADE;
DROP TABLE IF EXISTS plant_master CASCADE;
DROP TABLE IF EXISTS dc_master CASCADE;
DROP TABLE IF EXISTS sku_master CASCADE;

-- =============================================================================
-- 1. MASTER DATA TABLES
-- =============================================================================

-- SKU Master: Product catalog and lifecycle attributes
CREATE TABLE sku_master (
    sku_id VARCHAR(50) PRIMARY KEY,
    style_name VARCHAR(100) NOT NULL,
    category VARCHAR(50) NOT NULL,
    sub_category VARCHAR(50) NOT NULL,
    fabric_type VARCHAR(50) NOT NULL,
    color VARCHAR(30) NOT NULL,
    size VARCHAR(20) NOT NULL,
    season VARCHAR(30) NOT NULL,
    launch_date DATE NOT NULL,
    base_price DECIMAL(10, 2) NOT NULL,
    status VARCHAR(20) DEFAULT 'ACTIVE',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- DC Master: Distribution Centers
CREATE TABLE dc_master (
    dc_id VARCHAR(50) PRIMARY KEY,
    dc_name VARCHAR(100) NOT NULL,
    sku_id VARCHAR(50) REFERENCES sku_master(sku_id),
    primary_plant_id VARCHAR(50),
    reorder_point_units INT NOT NULL DEFAULT 0,
    safety_stock_units INT NOT NULL DEFAULT 0,
    service_level_target DECIMAL(5, 2) NOT NULL DEFAULT 0.95,
    lead_time_days INT NOT NULL DEFAULT 7,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Plant Master: Manufacturing Facilities
CREATE TABLE plant_master (
    plant_id VARCHAR(50) PRIMARY KEY,
    plant_name VARCHAR(100) NOT NULL,
    location VARCHAR(100) NOT NULL,
    specialization VARCHAR(100),
    category_capability VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Material Master: Raw Materials & Fabrics
CREATE TABLE material_master (
    material_id VARCHAR(50) PRIMARY KEY,
    material_name VARCHAR(100) NOT NULL,
    supplier_name VARCHAR(100) NOT NULL,
    moq_units INT NOT NULL DEFAULT 0,
    mcq_units INT NOT NULL DEFAULT 0,
    lead_time_weeks INT NOT NULL DEFAULT 4,
    cost_per_unit DECIMAL(10, 2) NOT NULL,
    available_stock DECIMAL(12, 2) NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- BOM (Bill of Materials): Connects SKU -> Raw Material
CREATE TABLE bom (
    bom_id SERIAL PRIMARY KEY,
    sku_id VARCHAR(50) REFERENCES sku_master(sku_id),
    material_id VARCHAR(50) REFERENCES material_master(material_id),
    quantity_required_per_unit DECIMAL(10, 4) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Cost Master: Unit Costs across processes
CREATE TABLE cost_master (
    cost_id SERIAL PRIMARY KEY,
    sku_id VARCHAR(50) REFERENCES sku_master(sku_id),
    plant_id VARCHAR(50) REFERENCES plant_master(plant_id),
    production_cost_per_unit DECIMAL(10, 2) NOT NULL,
    holding_cost_per_unit_week DECIMAL(10, 2) NOT NULL,
    stockout_cost_per_unit DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Production Capacity: Weekly plant line limits
CREATE TABLE production_capacity (
    capacity_id SERIAL PRIMARY KEY,
    plant_id VARCHAR(50) REFERENCES plant_master(plant_id),
    production_line_id VARCHAR(50) NOT NULL,
    week_start_date DATE NOT NULL,
    planned_capacity_units INT NOT NULL,
    utilized_capacity_units INT DEFAULT 0,
    capacity_utilization_pct DECIMAL(5, 2) DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =============================================================================
-- 2. PLANNING DATA TABLES
-- =============================================================================

-- Sales History: Historical demand signals
CREATE TABLE sales_history (
    record_id SERIAL PRIMARY KEY,
    sku_id VARCHAR(50) REFERENCES sku_master(sku_id),
    week_start_date DATE NOT NULL,
    dc_id VARCHAR(50) REFERENCES dc_master(dc_id),
    units_sold INT NOT NULL,
    unit_price DECIMAL(10, 2) NOT NULL,
    revenue DECIMAL(12, 2) NOT NULL,
    sell_through_rate DECIMAL(5, 2) DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Inventory: Current stock positions
CREATE TABLE inventory (
    inventory_id SERIAL PRIMARY KEY,
    sku_id VARCHAR(50) REFERENCES sku_master(sku_id),
    dc_id VARCHAR(50) REFERENCES dc_master(dc_id),
    week_start_date DATE NOT NULL,
    on_hand_units INT NOT NULL DEFAULT 0,
    in_transit_units INT NOT NULL DEFAULT 0,
    min_threshold INT NOT NULL DEFAULT 0,
    max_threshold INT NOT NULL DEFAULT 0,
    stock_status VARCHAR(30) DEFAULT 'HEALTHY',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Transportation: Logistics routes & capacity
CREATE TABLE transportation (
    transport_id SERIAL PRIMARY KEY,
    plant_id VARCHAR(50) REFERENCES plant_master(plant_id),
    dc_id VARCHAR(50) REFERENCES dc_master(dc_id),
    mode VARCHAR(30) NOT NULL,
    distance_km DECIMAL(10, 2) NOT NULL,
    transit_lead_time_days INT NOT NULL,
    shipment_cost_per_unit DECIMAL(10, 2) NOT NULL,
    max_transport_capacity_units INT NOT NULL,
    on_time_flag BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Forecasts: Model 1 Output Contract
CREATE TABLE forecasts (
    forecast_id VARCHAR(100) PRIMARY KEY,
    sku_id VARCHAR(50) REFERENCES sku_master(sku_id),
    dc_id VARCHAR(50) REFERENCES dc_master(dc_id),
    forecast_week DATE NOT NULL,
    forecast_units INT NOT NULL,
    lower_bound INT,
    upper_bound INT,
    forecast_confidence DECIMAL(5, 4),
    model_name VARCHAR(100) DEFAULT 'XGBoost_Regressor',
    model_version VARCHAR(50) DEFAULT '1.0.0',
    generated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Demand Reviews: Business adjustments layer
CREATE TABLE demand_reviews (
    review_id SERIAL PRIMARY KEY,
    forecast_id VARCHAR(100) REFERENCES forecasts(forecast_id),
    sku_id VARCHAR(50) REFERENCES sku_master(sku_id),
    dc_id VARCHAR(50) REFERENCES dc_master(dc_id),
    forecast_week DATE NOT NULL,
    original_forecast_units INT NOT NULL,
    business_adjustment_units INT NOT NULL DEFAULT 0,
    adjustment_reason VARCHAR(255),
    adjusted_by VARCHAR(100),
    reviewed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Consensus Demand: Post-review baseline demand input for Model 2
CREATE TABLE consensus_demand (
    consensus_id SERIAL PRIMARY KEY,
    sku_id VARCHAR(50) REFERENCES sku_master(sku_id),
    dc_id VARCHAR(50) REFERENCES dc_master(dc_id),
    forecast_week DATE NOT NULL,
    forecast_units INT NOT NULL,
    business_adjustment_units INT NOT NULL DEFAULT 0,
    consensus_demand_units INT NOT NULL,
    status VARCHAR(30) DEFAULT 'APPROVED',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =============================================================================
-- 3. S&OP PLAN & OPTIMIZATION TABLES (Model 2 Outputs)
-- =============================================================================

-- S&OP Plans: Core S&OP Header Record
CREATE TABLE sop_plans (
    plan_id VARCHAR(50) PRIMARY KEY,
    plan_name VARCHAR(100) NOT NULL,
    planning_cycle VARCHAR(30) NOT NULL, -- e.g. 2026-W34
    start_week DATE NOT NULL,
    end_week DATE NOT NULL,
    version_number VARCHAR(20) NOT NULL DEFAULT 'V1',
    status VARCHAR(30) DEFAULT 'DRAFT', -- DRAFT, RECONCILIATION, CONSENSUS_APPROVED, LOCKED
    solver_status VARCHAR(30),
    is_feasible BOOLEAN DEFAULT TRUE,
    total_cost DECIMAL(14, 2) DEFAULT 0.00,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Production Plan (Model 2 Output)
CREATE TABLE production_plan (
    plan_item_id SERIAL PRIMARY KEY,
    plan_id VARCHAR(50) REFERENCES sop_plans(plan_id),
    sku_id VARCHAR(50) REFERENCES sku_master(sku_id),
    plant_id VARCHAR(50) REFERENCES plant_master(plant_id),
    week_start_date DATE NOT NULL,
    planned_production_units INT NOT NULL,
    capacity_consumed DECIMAL(5, 2),
    production_cost DECIMAL(12, 2)
);

-- Procurement Plan (Model 2 Output)
CREATE TABLE procurement_plan (
    procurement_id SERIAL PRIMARY KEY,
    plan_id VARCHAR(50) REFERENCES sop_plans(plan_id),
    material_id VARCHAR(50) REFERENCES material_master(material_id),
    supplier_name VARCHAR(100),
    order_week DATE NOT NULL,
    expected_arrival_week DATE NOT NULL,
    order_quantity_units INT NOT NULL,
    total_procurement_cost DECIMAL(12, 2)
);

-- Inventory Plan (Model 2 Output)
CREATE TABLE inventory_plan (
    inv_plan_id SERIAL PRIMARY KEY,
    plan_id VARCHAR(50) REFERENCES sop_plans(plan_id),
    sku_id VARCHAR(50) REFERENCES sku_master(sku_id),
    dc_id VARCHAR(50) REFERENCES dc_master(dc_id),
    week_start_date DATE NOT NULL,
    projected_on_hand_units INT NOT NULL,
    safety_stock_target INT NOT NULL,
    holding_cost DECIMAL(12, 2)
);

-- Transportation Plan (Model 2 Output)
CREATE TABLE transportation_plan (
    trans_plan_id SERIAL PRIMARY KEY,
    plan_id VARCHAR(50) REFERENCES sop_plans(plan_id),
    sku_id VARCHAR(50) REFERENCES sku_master(sku_id),
    plant_id VARCHAR(50) REFERENCES plant_master(plant_id),
    dc_id VARCHAR(50) REFERENCES dc_master(dc_id),
    shipment_week DATE NOT NULL,
    shipped_units INT NOT NULL,
    transit_cost DECIMAL(12, 2)
);

-- =============================================================================
-- 4. MARKDOWN & SCENARIO TABLES
-- =============================================================================

-- Markdown History
CREATE TABLE markdown_history (
    markdown_id SERIAL PRIMARY KEY,
    sku_id VARCHAR(50) REFERENCES sku_master(sku_id),
    original_price DECIMAL(10, 2) NOT NULL,
    markdown_pct DECIMAL(5, 2) NOT NULL,
    markdown_price DECIMAL(10, 2) NOT NULL,
    units_sold INT NOT NULL,
    sell_through_rate DECIMAL(5, 2) NOT NULL,
    revenue DECIMAL(12, 2) NOT NULL,
    weeks_remaining INT NOT NULL
);

-- Markdown Recommendations
CREATE TABLE markdown_recommendations (
    rec_id SERIAL PRIMARY KEY,
    sku_id VARCHAR(50) REFERENCES sku_master(sku_id),
    current_price DECIMAL(10, 2) NOT NULL,
    inventory_coverage_weeks DECIMAL(5, 2) NOT NULL,
    recommended_markdown_pct DECIMAL(5, 2) NOT NULL,
    recommended_price DECIMAL(10, 2) NOT NULL,
    recommended_start_date DATE NOT NULL,
    recommendation_reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Scenarios Header
CREATE TABLE scenarios (
    scenario_id VARCHAR(50) PRIMARY KEY,
    scenario_name VARCHAR(100) NOT NULL,
    description TEXT,
    demand_multiplier DECIMAL(5, 2) DEFAULT 1.00,
    capacity_multiplier DECIMAL(5, 2) DEFAULT 1.00,
    lead_time_delta_weeks INT DEFAULT 0,
    markdown_pct DECIMAL(5, 2) DEFAULT 0.00,
    created_by VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Scenario Results
CREATE TABLE scenario_results (
    result_id SERIAL PRIMARY KEY,
    scenario_id VARCHAR(50) REFERENCES scenarios(scenario_id),
    total_production_units INT,
    total_procurement_cost DECIMAL(14, 2),
    total_unmet_demand_units INT,
    total_cost DECIMAL(14, 2),
    solver_status VARCHAR(30)
);

-- =============================================================================
-- 5. COLLABORATION & APPROVALS TABLES
-- =============================================================================

-- S&OP Functional Approvals
CREATE TABLE sop_approvals (
    approval_id SERIAL PRIMARY KEY,
    plan_id VARCHAR(50) REFERENCES sop_plans(plan_id),
    sales_approved BOOLEAN DEFAULT FALSE,
    production_approved BOOLEAN DEFAULT FALSE,
    inventory_approved BOOLEAN DEFAULT FALSE,
    procurement_approved BOOLEAN DEFAULT FALSE,
    logistics_approved BOOLEAN DEFAULT FALSE,
    overall_status VARCHAR(30) DEFAULT 'PENDING_APPROVAL',
    last_updated TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- S&OP Comments & Discussion
CREATE TABLE sop_comments (
    comment_id SERIAL PRIMARY KEY,
    plan_id VARCHAR(50) REFERENCES sop_plans(plan_id),
    department VARCHAR(50) NOT NULL, -- Sales, Production, Inventory, Procurement, Logistics
    commenter_name VARCHAR(100) NOT NULL,
    comment_text TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
