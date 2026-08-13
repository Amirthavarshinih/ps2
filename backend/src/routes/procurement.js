const express = require('express');
const router = express.Router();
const sopController = require('../controllers/sopController');

router.get('/', sopController.getProcurementPlan);

module.exports = router;
