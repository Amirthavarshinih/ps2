const supabase = require('../config/supabaseClient');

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

module.exports = {
  queryTable,
  getSkus: () => queryTable('sku_master'),
  getDcs: () => queryTable('dc_master'),
  getPlants: () => queryTable('plant_master'),
  getMaterials: () => queryTable('material_master'),
  getSalesHistory: () => queryTable('sales_history'),
  getForecasts: () => queryTable('forecasts'),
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
