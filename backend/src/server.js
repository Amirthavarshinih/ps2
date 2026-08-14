const app = require('./app');
const config = require('./config');
const forecastIngestionService = require('./services/forecastIngestionService');

const PORT = config.port;

app.listen(PORT, async () => {
  console.log(`==================================================`);
  console.log(`TrendWear Apparel P2 Express Backend Server`);
  console.log(`Running on port: http://localhost:${PORT}`);
  console.log(`Environment: ${config.env}`);
  console.log(`Health Check: http://localhost:${PORT}/api/health`);
  console.log(`==================================================`);

  // Auto-ingest Model 1 outputs on server start
  try {
    const ingestRes = await forecastIngestionService.ingestModel1Forecasts();
    console.log('[Startup Auto-Ingestion]:', ingestRes.message);
  } catch (err) {
    console.warn('[Startup Auto-Ingestion Warning]:', err.message);
  }
});
