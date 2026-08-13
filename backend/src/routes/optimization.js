const express = require('express');
const router = express.Router();
const sopController = require('../controllers/sopController');

router.get('/', sopController.getOptimization);

module.exports = router;
