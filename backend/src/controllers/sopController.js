const sopService = require('../services/sopService');
const forecastIngestionService = require('../services/forecastIngestionService');

exports.getDashboard = async (req, res) => {
  const skus = await sopService.getSkus();
  const forecasts = await sopService.getForecasts();
  const plans = await sopService.getSopPlans();
  const approvals = await sopService.getSopApprovals();
  const summary = await sopService.getForecastSummary();

  res.status(200).json({
    success: true,
    data: {
      planningCycle: '2026-W34 (Cycle 6)',
      currentPlanVersion: plans.data.length > 0 ? plans.data[0].version_number : 'SOP-2026-08-V1',
      metrics: {
        totalSkus: skus.data.length || summary.data.skuCount,
        activeForecasts: forecasts.data.length,
        totalForecastUnits: summary.data.totalForecastUnits,
        activePlans: plans.data.length,
        pendingApprovals: approvals.data.filter(a => a.overall_status === 'PENDING_APPROVAL').length
      },
      modelMetrics: summary.data.modelInfo,
      demandStatus: forecasts.data.length > 0 ? `Model 1 XGBoost Forecast Ready (${forecasts.data.length} records)` : 'Awaiting Model 1 Run',
      supplyStatus: plans.data.length > 0 ? 'Plan Generated' : 'Awaiting Model 2 Run',
      approvalStatus: approvals.data.length > 0 ? 'In Review' : 'No Active Approvals',
      activeExceptions: [],
      recentActivity: []
    },
    message: 'Executive Dashboard summary loaded.'
  });
};

exports.getForecasts = async (req, res) => {
  const { skuId, dcId, week } = req.query;
  const result = await sopService.getForecasts({ skuId, dcId, forecastWeek: week });
  const metrics = forecastIngestionService.getModel1Metrics();

  res.status(200).json({
    success: true,
    contract: {
      fields: [
        'Forecast_ID', 'SKU_ID', 'DC_ID', 'Forecast_Week', 'Forecast_Units',
        'Lower_Bound', 'Upper_Bound', 'Forecast_Confidence', 'Model_Name',
        'Model_Version', 'Generated_At'
      ]
    },
    modelInfo: metrics,
    count: result.count,
    data: result.data,
    message: result.message
  });
};

exports.getForecastSummary = async (req, res) => {
  const summary = await sopService.getForecastSummary();
  res.status(200).json(summary);
};

exports.getForecastById = async (req, res) => {
  const { id } = req.params;
  const result = await sopService.getForecastById(id);
  if (!result.success) {
    return res.status(404).json(result);
  }
  res.status(200).json(result);
};

exports.getForecastsBySku = async (req, res) => {
  const { skuId } = req.params;
  const result = await sopService.getForecastsBySku(skuId);
  res.status(200).json(result);
};

exports.getForecastsByDc = async (req, res) => {
  const { dcId } = req.params;
  const result = await sopService.getForecastsByDc(dcId);
  res.status(200).json(result);
};

exports.ingestForecasts = async (req, res) => {
  const result = await forecastIngestionService.ingestModel1Forecasts();
  if (!result.success) {
    return res.status(500).json(result);
  }
  res.status(200).json(result);
};

exports.getDemandReview = async (req, res) => {
  const reviews = await sopService.getDemandReviews();
  res.status(200).json({
    success: true,
    data: reviews.data,
    message: reviews.data.length > 0 ? 'Loaded demand reviews' : 'No data available'
  });
};

exports.getConsensusDemand = async (req, res) => {
  const consensus = await sopService.getConsensusDemand();
  res.status(200).json({
    success: true,
    data: consensus.data,
    message: consensus.data.length > 0 ? 'Loaded consensus demand' : 'No data available'
  });
};

exports.getSupplyReview = async (req, res) => {
  const capacity = await sopService.getProductionCapacity();
  const inventory = await sopService.getInventory();
  const transportation = await sopService.getTransportation();
  res.status(200).json({
    success: true,
    data: {
      capacities: capacity.data,
      inventory: inventory.data,
      transportation: transportation.data
    },
    message: (capacity.data.length > 0 || inventory.data.length > 0) ? 'Loaded supply constraints' : 'No data available'
  });
};

exports.getOptimization = async (req, res) => {
  const plans = await sopService.getSopPlans();
  res.status(200).json({
    success: true,
    contract: {
      inputs: ['Consensus Demand', 'Inventory', 'BOM', 'Cost', 'Material', 'Plant', 'Capacity', 'Transportation'],
      outputs: ['Production Plan', 'Procurement Plan', 'Inventory Plan', 'Transportation Plan', 'Unmet Demand', 'Solver Status', 'Feasibility', 'Total Cost']
    },
    data: plans.data,
    message: plans.data.length > 0 ? 'Loaded S&OP optimization results' : 'No data available'
  });
};

exports.getProductionPlan = async (req, res) => {
  const plan = await sopService.getProductionPlan();
  res.status(200).json({
    success: true,
    data: plan.data,
    message: plan.data.length > 0 ? 'Loaded production plan' : 'No data available'
  });
};

exports.getProcurementPlan = async (req, res) => {
  const plan = await sopService.getProcurementPlan();
  res.status(200).json({
    success: true,
    data: plan.data,
    message: plan.data.length > 0 ? 'Loaded procurement plan' : 'No data available'
  });
};

exports.getInventoryPlan = async (req, res) => {
  const plan = await sopService.getInventoryPlan();
  res.status(200).json({
    success: true,
    data: plan.data,
    message: plan.data.length > 0 ? 'Loaded inventory plan' : 'No data available'
  });
};

exports.getTransportationPlan = async (req, res) => {
  const plan = await sopService.getTransportationPlan();
  res.status(200).json({
    success: true,
    data: plan.data,
    message: plan.data.length > 0 ? 'Loaded transportation plan' : 'No data available'
  });
};

exports.getMarkdown = async (req, res) => {
  const markdown = await sopService.getMarkdownRecommendations();
  res.status(200).json({
    success: true,
    data: markdown.data,
    message: markdown.data.length > 0 ? 'Loaded markdown recommendations' : 'No data available'
  });
};

exports.getScenarios = async (req, res) => {
  const scenarios = await sopService.getScenarios();
  res.status(200).json({
    success: true,
    data: scenarios.data,
    message: scenarios.data.length > 0 ? 'Loaded what-if scenarios' : 'No data available'
  });
};

exports.getSopWorkspace = async (req, res) => {
  const plans = await sopService.getSopPlans();
  const comments = await sopService.getSopComments();
  res.status(200).json({
    success: true,
    data: {
      functions: ['Sales', 'Production', 'Inventory', 'Procurement', 'Logistics'],
      workflowStages: ['DRAFT', 'DEMAND_REVIEW', 'SUPPLY_REVIEW', 'RECONCILIATION', 'SCENARIO_ANALYSIS', 'TEAM_REVIEW', 'UNDER_REVISION', 'CONSENSUS', 'PLAN_LOCKED'],
      currentStage: plans.data.length > 0 ? plans.data[0].status : 'DRAFT',
      plans: plans.data,
      comments: comments.data
    },
    message: 'S&OP Workspace loaded.'
  });
};

exports.getApprovals = async (req, res) => {
  const approvals = await sopService.getSopApprovals();
  res.status(200).json({
    success: true,
    data: approvals.data,
    message: approvals.data.length > 0 ? 'Loaded functional approvals' : 'No data available'
  });
};

exports.getPlans = async (req, res) => {
  const plans = await sopService.getSopPlans();
  res.status(200).json({
    success: true,
    data: plans.data,
    message: plans.data.length > 0 ? 'Loaded plan versions' : 'No data available'
  });
};
