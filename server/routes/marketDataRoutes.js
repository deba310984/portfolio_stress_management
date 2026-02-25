const router = require('express').Router();
const ctrl = require('../controllers/marketDataController');

router.get('/quote/:symbol', ctrl.getQuote);
router.get('/quotes', ctrl.getMultipleQuotes);
router.get('/historical/:symbol', ctrl.getHistoricalPrices);
router.get('/aligned-returns', ctrl.getAlignedReturns);

module.exports = router;
