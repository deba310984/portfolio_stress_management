/**
 * ML Controller
 * Handles ML-related API requests and forwards them to the Python ML service.
 */

const mlService = require('../services/mlService');
const Portfolio = require('../models/Portfolio');

// POST /api/ml/optimize
exports.optimize = async (req, res) => {
  try {
    const { portfolioId, riskFreeRate } = req.body;
    let symbols = req.body.symbols;

    // If portfolioId provided, get symbols from portfolio
    if (portfolioId && !symbols) {
      const portfolio = await Portfolio.findById(portfolioId);
      if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });
      symbols = portfolio.holdings.map(h => h.symbol);
    }

    if (!symbols || symbols.length < 2) {
      return res.status(400).json({ error: 'Need at least 2 symbols' });
    }

    const result = await mlService.optimize({ symbols, riskFreeRate });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/ml/predict
exports.predict = async (req, res) => {
  try {
    const { portfolioId, horizon, model } = req.body;
    let symbols = req.body.symbols;

    if (portfolioId && !symbols) {
      const portfolio = await Portfolio.findById(portfolioId);
      if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });
      symbols = portfolio.holdings.map(h => h.symbol);
    }

    if (!symbols || symbols.length === 0) {
      return res.status(400).json({ error: 'No symbols provided' });
    }

    const result = await mlService.predict({ symbols, horizon, model });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/ml/regimes
exports.regimes = async (req, res) => {
  try {
    const { symbol, nRegimes } = req.body;
    const result = await mlService.regimes({ symbol: symbol || 'SPY', nRegimes });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/ml/factors
exports.factors = async (req, res) => {
  try {
    const { portfolioId, nComponents } = req.body;
    let symbols = req.body.symbols;

    if (portfolioId && !symbols) {
      const portfolio = await Portfolio.findById(portfolioId);
      if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });
      symbols = portfolio.holdings.map(h => h.symbol);
    }

    if (!symbols || symbols.length < 2) {
      return res.status(400).json({ error: 'Need at least 2 symbols' });
    }

    const result = await mlService.factors({ symbols, nComponents });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// POST /api/ml/volatility
exports.volatility = async (req, res) => {
  try {
    const { portfolioId, horizon } = req.body;
    let symbols = req.body.symbols;

    if (portfolioId && !symbols) {
      const portfolio = await Portfolio.findById(portfolioId);
      if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });
      symbols = portfolio.holdings.map(h => h.symbol);
    }

    if (!symbols || symbols.length === 0) {
      return res.status(400).json({ error: 'No symbols provided' });
    }

    const result = await mlService.volatility({ symbols, horizon });
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

// GET /api/ml/health
exports.health = async (req, res) => {
  try {
    const result = await mlService.checkHealth();
    res.json(result);
  } catch (err) {
    res.status(503).json({ error: 'ML service unavailable', details: err.message });
  }
};
