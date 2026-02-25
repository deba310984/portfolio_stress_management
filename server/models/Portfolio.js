const mongoose = require('mongoose');

const holdingSchema = new mongoose.Schema({
  symbol: { type: String, required: true, uppercase: true },
  name: { type: String, required: true },
  quantity: { type: Number, required: true, min: 0 },
  averageCost: { type: Number, required: true, min: 0 },
  currentPrice: { type: Number, default: 0 },
  marketValue: { type: Number, default: 0 },
  weight: { type: Number, default: 0 },
  sector: { type: String, default: 'Unknown' },
  assetClass: {
    type: String,
    enum: ['equity', 'fixed_income', 'commodity', 'crypto', 'cash', 'alternative'],
    default: 'equity'
  },
  beta: { type: Number, default: 1 },
  volatility: { type: Number, default: 0 },
  dailyReturns: [Number],
});

const portfolioSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String },
  holdings: [holdingSchema],
  totalValue: { type: Number, default: 0 },
  cash: { type: Number, default: 0 },
  benchmarkSymbol: { type: String, default: '^GSPC' },
  riskMetrics: {
    portfolioBeta: { type: Number, default: 0 },
    portfolioVolatility: { type: Number, default: 0 },
    sharpeRatio: { type: Number, default: 0 },
    maxDrawdown: { type: Number, default: 0 },
    valueAtRisk95: { type: Number, default: 0 },
    valueAtRisk99: { type: Number, default: 0 },
    conditionalVaR95: { type: Number, default: 0 },
    expectedShortfall: { type: Number, default: 0 },
    correlationMatrix: { type: mongoose.Schema.Types.Mixed },
    covarianceMatrix: { type: mongoose.Schema.Types.Mixed },
  },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
});

portfolioSchema.pre('save', function (next) {
  this.updatedAt = new Date();
  // Calculate total portfolio value
  this.totalValue = this.holdings.reduce((sum, h) => sum + h.marketValue, 0) + this.cash;
  // Calculate weights
  if (this.totalValue > 0) {
    this.holdings.forEach(h => {
      h.marketValue = h.quantity * h.currentPrice;
      h.weight = h.marketValue / this.totalValue;
    });
  }
  next();
});

module.exports = mongoose.model('Portfolio', portfolioSchema);
