const StressTestResult = require('../models/StressTestResult');
const Portfolio = require('../models/Portfolio');
const Scenario = require('../models/Scenario');
const reportService = require('../services/reportService');

/**
 * Generate PDF report
 */
exports.generatePDF = async (req, res) => {
  try {
    const result = await StressTestResult.findById(req.params.resultId);
    if (!result) return res.status(404).json({ error: 'Result not found' });

    const portfolio = await Portfolio.findById(result.portfolio);
    const scenario = await Scenario.findById(result.scenario);

    const pdfBuffer = await reportService.generatePDFReport(result, portfolio, scenario);

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=stress-test-report-${result._id}.pdf`);
    res.send(pdfBuffer);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Generate CSV report
 */
exports.generateCSV = async (req, res) => {
  try {
    const result = await StressTestResult.findById(req.params.resultId);
    if (!result) return res.status(404).json({ error: 'Result not found' });

    const csv = reportService.generateCSVReport(result);

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=stress-test-results-${result._id}.csv`);
    res.send(csv);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Generate JSON summary report
 */
exports.generateSummary = async (req, res) => {
  try {
    const result = await StressTestResult.findById(req.params.resultId);
    if (!result) return res.status(404).json({ error: 'Result not found' });

    const portfolio = await Portfolio.findById(result.portfolio);
    const scenario = await Scenario.findById(result.scenario);

    const summary = reportService.generateSummaryReport(result, portfolio, scenario);
    res.json(summary);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};
