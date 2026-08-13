const app = require('./app');
const config = require('./config');

const PORT = config.port;

app.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`TrendWear Apparel P2 Express Backend Server`);
  console.log(`Running on port: http://localhost:${PORT}`);
  console.log(`Environment: ${config.env}`);
  console.log(`Health Check: http://localhost:${PORT}/api/health`);
  console.log(`==================================================`);
});
