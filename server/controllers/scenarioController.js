const Scenario = require('../models/Scenario');
const marketDataService = require('../services/marketDataService');

/**
 * Create a new scenario
 */
exports.createScenario = async (req, res) => {
  try {
    const scenario = new Scenario(req.body);
    await scenario.save();
    res.status(201).json(scenario);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Get all scenarios
 */
exports.getScenarios = async (req, res) => {
  try {
    const { category } = req.query;
    const filter = category ? { category } : {};
    const scenarios = await Scenario.find(filter).sort({ updatedAt: -1 });
    res.json(scenarios);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Get a single scenario
 */
exports.getScenario = async (req, res) => {
  try {
    const scenario = await Scenario.findById(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    res.json(scenario);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Update a scenario
 */
exports.updateScenario = async (req, res) => {
  try {
    const scenario = await Scenario.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    res.json(scenario);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Delete a scenario
 */
exports.deleteScenario = async (req, res) => {
  try {
    const scenario = await Scenario.findByIdAndDelete(req.params.id);
    if (!scenario) return res.status(404).json({ error: 'Scenario not found' });
    res.json({ message: 'Scenario deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Get available historical events
 */
exports.getHistoricalEvents = async (req, res) => {
  try {
    res.json(marketDataService.HISTORICAL_EVENTS);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Seed preset scenarios
 */
exports.seedPresets = async (req, res) => {
  try {
    const existingPresets = await Scenario.countDocuments({ isPreset: true });
    if (existingPresets > 0) {
      return res.json({ message: 'Presets already exist', count: existingPresets });
    }

    const presets = [
      {
        name: 'Market Crash -20%',
        description: 'A broad market decline of 20%, similar to a rapid bear market',
        category: 'hypothetical',
        severity: 'severe',
        isPreset: true,
        shocks: [{ factor: 'market', shockType: 'relative', magnitude: -20, description: 'Broad market decline' }],
      },
      {
        name: 'Market Correction -10%',
        description: 'A standard market correction of 10%',
        category: 'hypothetical',
        severity: 'moderate',
        isPreset: true,
        shocks: [{ factor: 'market', shockType: 'relative', magnitude: -10, description: 'Market correction' }],
      },
      {
        name: 'Rate Shock +200bps',
        description: 'Interest rates rise by 200 basis points',
        category: 'hypothetical',
        severity: 'severe',
        isPreset: true,
        shocks: [
          { factor: 'interest_rate', shockType: 'absolute', magnitude: 2, description: '+200bps rate hike' },
          { factor: 'market', shockType: 'relative', magnitude: -8, description: 'Market reaction to rate hike' },
        ],
      },
      {
        name: 'Volatility Spike (VIX 50)',
        description: 'Extreme volatility event with VIX reaching 50',
        category: 'hypothetical',
        severity: 'extreme',
        isPreset: true,
        shocks: [
          { factor: 'volatility', shockType: 'absolute', magnitude: 150, description: 'VIX spike to 50' },
          { factor: 'market', shockType: 'relative', magnitude: -15, description: 'Market selloff' },
        ],
      },
      {
        name: 'COVID-19 Replay',
        description: 'Replay the Feb-Mar 2020 COVID crash market conditions',
        category: 'historical',
        severity: 'extreme',
        isPreset: true,
        historicalEvent: { name: 'COVID-19 Crash', startDate: new Date('2020-02-19'), endDate: new Date('2020-03-23') },
        shocks: [],
      },
      {
        name: '2008 Financial Crisis Replay',
        description: 'Replay the 2008-2009 global financial crisis',
        category: 'historical',
        severity: 'extreme',
        isPreset: true,
        historicalEvent: { name: '2008 Financial Crisis', startDate: new Date('2008-09-01'), endDate: new Date('2009-03-09') },
        shocks: [],
      },
      {
        name: 'Monte Carlo - Normal (10K sims)',
        description: '10,000 path Monte Carlo simulation with normal distribution over 1 year',
        category: 'monte_carlo',
        severity: 'moderate',
        isPreset: true,
        monteCarloParams: {
          numSimulations: 10000,
          timeHorizon: 252,
          confidenceLevel: 0.95,
          distributionType: 'normal',
        },
        shocks: [],
      },
      {
        name: 'Monte Carlo - Fat Tails (t-dist)',
        description: '10,000 path Monte Carlo with Student-t distribution (df=5) capturing fat tails',
        category: 'monte_carlo',
        severity: 'severe',
        isPreset: true,
        monteCarloParams: {
          numSimulations: 10000,
          timeHorizon: 252,
          confidenceLevel: 0.99,
          distributionType: 't_distribution',
          degreesOfFreedom: 5,
        },
        shocks: [],
      },
      {
        name: 'Stagflation Scenario',
        description: 'GDP declines, inflation rises, rates rise, unemployment increases',
        category: 'macro_economic',
        severity: 'severe',
        isPreset: true,
        macroShocks: { gdpChange: -3, inflationChange: 4, interestRateChange: 2, unemploymentChange: 3, vixLevel: 35 },
        shocks: [],
      },
      {
        name: 'Tech Sector Crash',
        description: 'Technology sector drops 30% while broader market declines 10%',
        category: 'factor_based',
        severity: 'severe',
        isPreset: true,
        shocks: [
          { factor: 'market', shockType: 'relative', magnitude: -10, description: 'Broad market decline' },
          { factor: 'sector_rotation', shockType: 'relative', magnitude: -20, targetSectors: ['Technology'], description: 'Additional tech sector shock' },
        ],
      },
      {
        name: 'Reverse Stress: -25% Loss',
        description: 'Find the minimum market shock needed to cause a 25% portfolio loss',
        category: 'reverse',
        severity: 'extreme',
        isPreset: true,
        reverseStressParams: { targetLoss: -25, targetMetric: 'total_loss' },
        shocks: [],
      },
    ];

    await Scenario.insertMany(presets);
    res.status(201).json({ message: 'Preset scenarios created', count: presets.length });
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};
