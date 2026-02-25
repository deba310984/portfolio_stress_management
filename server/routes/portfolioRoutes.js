const router = require('express').Router();
const ctrl = require('../controllers/portfolioController');

router.post('/', ctrl.createPortfolio);
router.get('/', ctrl.getPortfolios);
router.get('/:id', ctrl.getPortfolio);
router.put('/:id', ctrl.updatePortfolio);
router.delete('/:id', ctrl.deletePortfolio);
router.post('/:id/refresh', ctrl.refreshPrices);

module.exports = router;
