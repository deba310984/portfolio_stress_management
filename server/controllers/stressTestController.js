const Portfolio = require('../models/Portfolio');
const Scenario = require('../models/Scenario');
const StressTestResult = require('../models/StressTestResult');
const stressTestEngine = require('../services/stressTestEngine');

/**
 * Run a stress test
 */
exports.runStressTest = async (req, res) => {
  try {
    const { portfolioId, scenarioId } = req.body;

    const portfolio = await Portfolio.findById(portfolioId);
    if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });

    const scenario = await Scenario.findById(scenarioId);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });

    // Create initial result record
    let result = new StressTestResult({
      portfolio: portfolio._id,
      scenario: scenario._id,
      status: 'running',
    });
    await result.save();

    try {
      // Run the stress test
      const testResult = await stressTestEngine.runStressTest(portfolio, scenario);

      // Update with results
      result.status = testResult.status;
      result.executionTime = testResult.executionTime;
      result.summary = testResult.summary;
      result.holdingResults = testResult.holdingResults;
      result.stressedRiskMetrics = testResult.stressedRiskMetrics;
      result.monteCarloResults = testResult.monteCarloResults;
      result.factorDecomposition = testResult.factorDecomposition;
      result.sensitivityAnalysis = testResult.sensitivityAnalysis;
      await result.save();

      // Populate references
      result = await StressTestResult.findById(result._id)
        .populate('portfolio', 'name totalValue')
        .populate('scenario', 'name category severity');

      res.status(201).json(result);
    } catch (testError) {
      result.status = 'failed';
      await result.save();
      throw testError;
    }
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Run multiple stress tests (batch)
 */
exports.runBatchStressTest = async (req, res) => {
  try {
    const { portfolioId, scenarioIds } = req.body;

    const portfolio = await Portfolio.findById(portfolioId);
    if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });

    const scenarios = await Scenario.find({ _id: { $in: scenarioIds } });
    if (!scenarios.length) return res.status(404).json({ error: 'No scenarios found' });

    const results = [];
    for (const scenario of scenarios) {
      try {
        let result = new StressTestResult({
          portfolio: portfolio._id,
          scenario: scenario._id,
          status: 'running',
        });
        await result.save();

        const testResult = await stressTestEngine.runStressTest(portfolio, scenario);
        result.status = testResult.status;
        result.executionTime = testResult.executionTime;
        result.summary = testResult.summary;
        result.holdingResults = testResult.holdingResults;
        result.stressedRiskMetrics = testResult.stressedRiskMetrics;
        result.monteCarloResults = testResult.monteCarloResults;
        result.factorDecomposition = testResult.factorDecomposition;
        result.sensitivityAnalysis = testResult.sensitivityAnalysis;
        await result.save();
        results.push(result);
      } catch (err) {
        results.push({ scenario: scenario.name, error: err.message, status: 'failed' });
      }
    }

    res.status(201).json(results);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Get all stress test results
 */
exports.getResults = async (req, res) => {
  try {
    const { portfolioId, scenarioId, status } = req.query;
    const filter = {};
    if (portfolioId) filter.portfolio = portfolioId;
    if (scenarioId) filter.scenario = scenarioId;
    if (status) filter.status = status;

    const results = await StressTestResult.find(filter)
      .populate('portfolio', 'name totalValue')
      .populate('scenario', 'name category severity')
      .sort({ createdAt: -1 });

    res.json(results);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Get a single stress test result
 */
exports.getResult = async (req, res) => {
  try {
    const result = await StressTestResult.findById(req.params.id)
      .populate('portfolio')
      .populate('scenario');

    if (!result) return res.status(404).json({ error: 'Result not found' });
    res.json(result);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Delete a stress test result
 */
exports.deleteResult = async (req, res) => {
  try {
    const result = await StressTestResult.findByIdAndDelete(req.params.id);
    if (!result) return res.status(404).json({ error: 'Result not found' });
    res.json({ message: 'Result deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Compare multiple stress test results
 */
exports.compareResults = async (req, res) => {
  try {
    const { resultIds } = req.body;
    const results = await StressTestResult.find({ _id: { $in: resultIds } })
      .populate('portfolio', 'name totalValue')
      .populate('scenario', 'name category severity');

    const comparison = results.map(r => ({
      id: r._id,
      portfolio: r.portfolio?.name,
      scenario: r.scenario?.name,
      category: r.scenario?.category,
      severity: r.scenario?.severity,
      originalValue: r.summary?.originalPortfolioValue,
      stressedValue: r.summary?.stressedPortfolioValue,
      totalPnL: r.summary?.totalPnL,
      totalPnLPercent: r.summary?.totalPnLPercent,
      var95: r.stressedRiskMetrics?.valueAtRisk95,
      cvar95: r.stressedRiskMetrics?.conditionalVaR95,
      maxDrawdown: r.stressedRiskMetrics?.maxDrawdown,
      executionTime: r.executionTime,
    }));

    res.json(comparison);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};
