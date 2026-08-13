const express = require('express');
const router = express.Router();
const sopController = require('../controllers/sopController');

router.get('/', sopController.getDashboard);

module.exports = router;
