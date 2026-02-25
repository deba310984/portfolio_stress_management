const mongoose = require('mongoose');

const shockSchema = new mongoose.Schema({
  factor: {
    type: String,
    required: true,
    // e.g., 'market', 'interest_rate', 'volatility', 'credit_spread', 'fx', 'commodity', 'sector_rotation', 'custom'
  },
  shockType: {
    type: String,
    enum: ['absolute', 'relative', 'percentile'],
    default: 'relative'
  },
  magnitude: { type: Number, required: true },
  // For sector/symbol-specific shocks
  targetSymbols: [String],
  targetSectors: [String],
  description: { type: String },
});

const scenarioSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String },
  category: {
    type: String,
    enum: [
      'historical',       // Based on historical events
      'hypothetical',     // User-defined what-if
      'monte_carlo',      // Random simulation
      'factor_based',     // Factor model shocks
      'reverse',          // Find scenario causing target loss
      'macro_economic',   // GDP, inflation, rates changes
    ],
    required: true
  },
  severity: {
    type: String,
    enum: ['mild', 'moderate', 'severe', 'extreme'],
    default: 'moderate'
  },
  // For historical scenarios
  historicalEvent: {
    name: { type: String },
    startDate: { type: Date },
    endDate: { type: Date },
  },
  // Shocks to apply
  shocks: [shockSchema],
  // Monte Carlo params
  monteCarloParams: {
    numSimulations: { type: Number, default: 10000 },
    timeHorizon: { type: Number, default: 252 }, // trading days
    confidenceLevel: { type: Number, default: 0.95 },
    distributionType: {
      type: String,
      enum: ['normal', 't_distribution', 'historical_bootstrap'],
      default: 'normal'
    },
    degreesOfFreedom: { type: Number, default: 5 }, // for t-distribution
  },
  // Macro shock params
  macroShocks: {
    gdpChange: { type: Number, default: 0 },
    inflationChange: { type: Number, default: 0 },
    interestRateChange: { type: Number, default: 0 },
    unemploymentChange: { type: Number, default: 0 },
    vixLevel: { type: Number },
  },
  // For reverse stress test
  reverseStressParams: {
    targetLoss: { type: Number },
    targetMetric: {
      type: String,
      enum: ['total_loss', 'var_breach', 'drawdown'],
      default: 'total_loss'
    },
  },
  isPreset: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

scenarioSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  next();
});

module.exports = mongoose.model('Scenario', scenarioSchema);
