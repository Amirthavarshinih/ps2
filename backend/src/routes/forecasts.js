const express = require('express');
const router = express.Router();
const sopController = require('../controllers/sopController');

// Sub-routes must be ordered so '/summary', '/ingest', '/by-sku', '/by-dc' are evaluated before '/:id'
router.get('/summary', sopController.getForecastSummary);
router.post('/ingest', sopController.ingestForecasts);
router.get('/by-sku/:skuId', sopController.getForecastsBySku);
router.get('/by-dc/:dcId', sopController.getForecastsByDc);
router.get('/:id', sopController.getForecastById);
router.get('/', sopController.getForecasts);

module.exports = router;
