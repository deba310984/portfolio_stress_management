const express = require('express');
const router = express.Router();
const mlController = require('../controllers/mlController');

router.post('/optimize', mlController.optimize);
router.post('/predict', mlController.predict);
router.post('/regimes', mlController.regimes);
router.post('/factors', mlController.factors);
router.post('/volatility', mlController.volatility);
router.get('/health', mlController.health);

module.exports = router;
