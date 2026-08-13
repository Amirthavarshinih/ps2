const express = require('express');
const cors = require('cors');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

// Route imports
const healthRoutes = require('./routes/health');
const dashboardRoutes = require('./routes/dashboard');
const forecastsRoutes = require('./routes/forecasts');
const demandReviewRoutes = require('./routes/demandReview');
const consensusDemandRoutes = require('./routes/consensusDemand');
const supplyRoutes = require('./routes/supply');
const optimizationRoutes = require('./routes/optimization');
const productionRoutes = require('./routes/production');
const procurementRoutes = require('./routes/procurement');
const inventoryRoutes = require('./routes/inventory');
const transportationRoutes = require('./routes/transportation');
const markdownRoutes = require('./routes/markdown');
const scenariosRoutes = require('./routes/scenarios');
const sopRoutes = require('./routes/sop');
const approvalsRoutes = require('./routes/approvals');
const plansRoutes = require('./routes/plans');

const app = express();

// Global Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Register API Route Groups
app.use('/api/health', healthRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/forecasts', forecastsRoutes);
app.use('/api/demand-review', demandReviewRoutes);
app.use('/api/consensus-demand', consensusDemandRoutes);
app.use('/api/supply', supplyRoutes);
app.use('/api/optimization', optimizationRoutes);
app.use('/api/production', productionRoutes);
app.use('/api/procurement', procurementRoutes);
app.use('/api/inventory', inventoryRoutes);
app.use('/api/transportation', transportationRoutes);
app.use('/api/markdown', markdownRoutes);
app.use('/api/scenarios', scenariosRoutes);
app.use('/api/sop', sopRoutes);
app.use('/api/approvals', approvalsRoutes);
app.use('/api/plans', plansRoutes);

// 404 & Error Handler Middlewares
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
