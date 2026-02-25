const mongoose = require('mongoose');

const holdingResultSchema = new mongoose.Schema({
  symbol: { type: String, required: true },
  name: { type: String },
  originalValue: { type: Number },
  stressedValue: { type: Number },
  pnl: { type: Number },
  pnlPercent: { type: Number },
  contribution: { type: Number }, // contribution to portfolio loss
  weight: { type: Number },
});

const distributionBucketSchema = new mongoose.Schema({
  rangeStart: Number,
  rangeEnd: Number,
  count: Number,
  frequency: Number,
});

const stressTestResultSchema = new mongoose.Schema({
  portfolio: { type: mongoose.Schema.Types.ObjectId, ref: 'Portfolio', required: true },
  scenario: { type: mongoose.Schema.Types.ObjectId, ref: 'Scenario', required: true },
  status: {
    type: String,
    enum: ['pending', 'running', 'completed', 'failed'],
    default: 'pending'
  },
  executionTime: { type: Number }, // ms

  // Summary results
  summary: {
    originalPortfolioValue: { type: Number },
    stressedPortfolioValue: { type: Number },
    totalPnL: { type: Number },
    totalPnLPercent: { type: Number },
    worstCaseLoss: { type: Number },
    bestCaseGain: { type: Number },
    expectedLoss: { type: Number },
    medianOutcome: { type: Number },
  },

  // Per-holding results
  holdingResults: [holdingResultSchema],

  // Risk metrics under stress
  stressedRiskMetrics: {
    valueAtRisk95: { type: Number },
    valueAtRisk99: { type: Number },
    conditionalVaR95: { type: Number },
    expectedShortfall: { type: Number },
    maxDrawdown: { type: Number },
    stressedVolatility: { type: Number },
    stressedBeta: { type: Number },
    stressedSharpe: { type: Number },
  },

  // Monte Carlo specific results
  monteCarloResults: {
    simulationPaths: { type: Number },
    meanReturn: { type: Number },
    stdDeviation: { type: Number },
    skewness: { type: Number },
    kurtosis: { type: Number },
    percentiles: {
      p1: Number, p5: Number, p10: Number, p25: Number,
      p50: Number, p75: Number, p90: Number, p95: Number, p99: Number,
    },
    distributionBuckets: [distributionBucketSchema],
    tailRiskMetrics: {
      leftTailProbability: Number,
      rightTailProbability: Number,
      tailRatio: Number,
    },
    // Sampled paths for visualization (e.g., 100 paths)
    samplePaths: [[Number]],
  },

  // Factor decomposition
  factorDecomposition: {
    marketRisk: { type: Number },
    sectorRisk: { type: Number },
    idiosyncraticRisk: { type: Number },
    interestRateRisk: { type: Number },
    creditRisk: { type: Number },
  },

  // Sensitivity analysis
  sensitivityAnalysis: [{
    factor: String,
    shockLevels: [Number],
    pnlAtEachLevel: [Number],
  }],

  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model('StressTestResult', stressTestResultSchema);
