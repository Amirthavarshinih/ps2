const supabase = require('../config/supabaseClient');
const forecastIngestionService = require('./forecastIngestionService');

/**
 * Safely query Supabase table with error catching.
 * Returns { success, data, message, error }
 */
const queryTable = async (tableName, defaultData = []) => {
  if (!supabase) {
    return {
      success: true,
      data: defaultData,
      message: `Database connection unavailable. Returning empty dataset for ${tableName}.`,
      connected: false
    };
  }

  try {
    const { data, error } = await supabase.from(tableName).select('*');
    if (error) {
      console.error(`[Supabase Error - ${tableName}]:`, error.message);
      return {
        success: false,
        data: defaultData,
        message: `Query error on ${tableName}: ${error.message}`,
        error: error.message,
        connected: true
      };
    }

    return {
      success: true,
      data: data || [],
      message: (data && data.length > 0) ? `Fetched ${data.length} records from ${tableName}` : `No data available in ${tableName}`,
      connected: true
    };
  } catch (err) {
    console.error(`[Supabase Exception - ${tableName}]:`, err.message);
    return {
      success: false,
      data: defaultData,
      message: `Exception querying ${tableName}: ${err.message}`,
      error: err.message,
      connected: false
    };
  }
};

/**
 * Helper to normalize row objects from Supabase (lowercase keys) or CSV (CamelCase keys)
 */
function normalizeForecastRow(r) {
  return {
    Forecast_ID: r.forecast_id || r.Forecast_ID,
    SKU_ID: r.sku_id || r.SKU_ID,
    DC_ID: r.dc_id || r.DC_ID,
    Forecast_Week: r.forecast_week || r.Forecast_Week,
    Forecast_Units: parseInt(r.forecast_units || r.Forecast_Units || 0, 10),
    Lower_Bound: parseInt(r.lower_bound || r.Lower_Bound || 0, 10),
    Upper_Bound: parseInt(r.upper_bound || r.Upper_Bound || 0, 10),
    Forecast_Confidence: parseFloat(r.forecast_confidence || r.Forecast_Confidence || 0),
    Model_Name: r.model_name || r.Model_Name || 'XGBoost_Regressor',
    Model_Version: r.model_version || r.Model_Version || '1.0.0',
    Generated_At: r.generated_at || r.Generated_At || new Date().toISOString()
  };
}

/**
 * Retrieves forecasts from Supabase or local Model 1 CSV fallback
 */
async function getForecasts(filters = {}) {
  let rawRows = [];
  
  if (supabase) {
    let query = supabase.from('forecasts').select('*');
    if (filters.skuId) query = query.eq('sku_id', filters.skuId);
    if (filters.dcId) query = query.eq('dc_id', filters.dcId);
    if (filters.forecastWeek) query = query.eq('forecast_week', filters.forecastWeek);
    
    const { data, error } = await query;
    if (!error && data && data.length > 0) {
      rawRows = data;
    }
  }

  // Fallback to Model 1 output CSV if DB is empty
  if (rawRows.length === 0) {
    rawRows = forecastIngestionService.getLocalModel1Outputs();
    if (filters.skuId && filters.skuId !== 'ALL') {
      rawRows = rawRows.filter(r => (r.SKU_ID || r.sku_id) === filters.skuId);
    }
    if (filters.dcId && filters.dcId !== 'ALL') {
      rawRows = rawRows.filter(r => (r.DC_ID || r.dc_id) === filters.dcId);
    }
    if (filters.forecastWeek && filters.forecastWeek !== 'ALL') {
      rawRows = rawRows.filter(r => (r.Forecast_Week || r.forecast_week) === filters.forecastWeek);
    }
  }

  const normalized = rawRows.map(normalizeForecastRow);
  return {
    success: true,
    data: normalized,
    count: normalized.length,
    message: normalized.length > 0 ? `Loaded ${normalized.length} Model 1 forecasts` : 'No data available'
  };
}

/**
 * Retrieves forecast summary statistics and model metrics
 */
async function getForecastSummary() {
  const result = await getForecasts();
  const rows = result.data || [];
  const metrics = forecastIngestionService.getModel1Metrics();

  const totalUnits = rows.reduce((sum, r) => sum + (r.Forecast_Units || 0), 0);
  const skuSet = new Set(rows.map(r => r.SKU_ID));
  const dcSet = new Set(rows.map(r => r.DC_ID));
  const weekSet = new Set(rows.map(r => r.Forecast_Week));

  // Compute breakdown by SKU
  const bySku = {};
  rows.forEach(r => {
    bySku[r.SKU_ID] = (bySku[r.SKU_ID] || 0) + r.Forecast_Units;
  });

  // Compute breakdown by DC
  const byDc = {};
  rows.forEach(r => {
    byDc[r.DC_ID] = (byDc[r.DC_ID] || 0) + r.Forecast_Units;
  });

  // Compute breakdown by Week
  const byWeek = {};
  rows.forEach(r => {
    byWeek[r.Forecast_Week] = (byWeek[r.Forecast_Week] || 0) + r.Forecast_Units;
  });

  return {
    success: true,
    data: {
      totalForecastUnits: totalUnits,
      totalRecords: rows.length,
      skuCount: skuSet.size,
      dcCount: dcSet.size,
      weeksHorizon: Array.from(weekSet).sort(),
      bySku,
      byDc,
      byWeek,
      modelInfo: metrics
    },
    message: 'Forecast summary and model metrics compiled.'
  };
}

/**
 * Retrieves single forecast by ID
 */
async function getForecastById(forecastId) {
  const result = await getForecasts();
  const found = result.data.find(r => r.Forecast_ID === forecastId);
  if (!found) {
    return { success: false, data: null, message: `Forecast ID '${forecastId}' not found.` };
  }
  return { success: true, data: found, message: `Found forecast ID ${forecastId}` };
}

/**
 * Retrieves forecasts by SKU ID
 */
async function getForecastsBySku(skuId) {
  return getForecasts({ skuId });
}

/**
 * Retrieves forecasts by DC ID
 */
async function getForecastsByDc(dcId) {
  return getForecasts({ dcId });
}

module.exports = {
  queryTable,
  getSkus: () => queryTable('sku_master'),
  getDcs: () => queryTable('dc_master'),
  getPlants: () => queryTable('plant_master'),
  getMaterials: () => queryTable('material_master'),
  getSalesHistory: () => queryTable('sales_history'),
  getForecasts,
  getForecastSummary,
  getForecastById,
  getForecastsBySku,
  getForecastsByDc,
  getDemandReviews: () => queryTable('demand_reviews'),
  getConsensusDemand: () => queryTable('consensus_demand'),
  getProductionCapacity: () => queryTable('production_capacity'),
  getInventory: () => queryTable('inventory'),
  getTransportation: () => queryTable('transportation'),
  getSopPlans: () => queryTable('sop_plans'),
  getProductionPlan: () => queryTable('production_plan'),
  getProcurementPlan: () => queryTable('procurement_plan'),
  getInventoryPlan: () => queryTable('inventory_plan'),
  getTransportationPlan: () => queryTable('transportation_plan'),
  getMarkdownRecommendations: () => queryTable('markdown_recommendations'),
  getScenarios: () => queryTable('scenarios'),
  getSopApprovals: () => queryTable('sop_approvals'),
  getSopComments: () => queryTable('sop_comments')
};
