const router = require('express').Router();
const ctrl = require('../controllers/scenarioController');

router.post('/', ctrl.createScenario);
router.get('/', ctrl.getScenarios);
router.get('/historical-events', ctrl.getHistoricalEvents);
router.post('/seed-presets', ctrl.seedPresets);
router.get('/:id', ctrl.getScenario);
router.put('/:id', ctrl.updateScenario);
router.delete('/:id', ctrl.deleteScenario);

module.exports = router;
