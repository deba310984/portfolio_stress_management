const router = require('express').Router();
const ctrl = require('../controllers/reportController');

router.get('/:resultId/pdf', ctrl.generatePDF);
router.get('/:resultId/csv', ctrl.generateCSV);
router.get('/:resultId/summary', ctrl.generateSummary);

module.exports = router;
