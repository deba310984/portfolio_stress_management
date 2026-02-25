const router = require('express').Router();
const ctrl = require('../controllers/stressTestController');

router.post('/run', ctrl.runStressTest);
router.post('/run-batch', ctrl.runBatchStressTest);
router.get('/', ctrl.getResults);
router.get('/:id', ctrl.getResult);
router.delete('/:id', ctrl.deleteResult);
router.post('/compare', ctrl.compareResults);

module.exports = router;
