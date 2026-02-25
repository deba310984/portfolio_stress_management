const Portfolio = require('../models/Portfolio');
const marketDataService = require('../services/marketDataService');
const stats = require('../utils/statistics');

/**
 * Create a new portfolio
 */
exports.createPortfolio = async (req, res) => {
  try {
    const { name, description, holdings, cash, benchmarkSymbol } = req.body;

    // Fetch current prices for all holdings
    const symbols = holdings.map(h => h.symbol);
    const quotes = await marketDataService.getMultipleQuotes(symbols);
    const quoteMap = {};
    quotes.forEach(q => { quoteMap[q.symbol] = q; });

    const enrichedHoldings = holdings.map(h => {
      const quote = quoteMap[h.symbol.toUpperCase()];
      const currentPrice = quote?.price || h.currentPrice || h.averageCost;
      const marketValue = h.quantity * currentPrice;
      return {
        ...h,
        currentPrice,
        marketValue,
        name: h.name || quote?.name || h.symbol,
        sector: h.sector || quote?.sector || 'Unknown',
        beta: h.beta || quote?.beta || 1,
      };
    });

    const portfolio = new Portfolio({
      name,
      description,
      holdings: enrichedHoldings,
      cash: cash || 0,
      benchmarkSymbol: benchmarkSymbol || '^GSPC',
    });

    await portfolio.save();

    // Calculate risk metrics
    await calculateRiskMetrics(portfolio);

    res.status(201).json(portfolio);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Get all portfolios
 */
exports.getPortfolios = async (req, res) => {
  try {
    const portfolios = await Portfolio.find().sort({ updatedAt: -1 });
    res.json(portfolios);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Get a single portfolio by ID
 */
exports.getPortfolio = async (req, res) => {
  try {
    const portfolio = await Portfolio.findById(req.params.id);
    if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });
    res.json(portfolio);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Update a portfolio
 */
exports.updatePortfolio = async (req, res) => {
  try {
    const portfolio = await Portfolio.findById(req.params.id);
    if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });

    const { name, description, holdings, cash, benchmarkSymbol } = req.body;

    if (name) portfolio.name = name;
    if (description !== undefined) portfolio.description = description;
    if (cash !== undefined) portfolio.cash = cash;
    if (benchmarkSymbol) portfolio.benchmarkSymbol = benchmarkSymbol;

    if (holdings) {
      const symbols = holdings.map(h => h.symbol);
      const quotes = await marketDataService.getMultipleQuotes(symbols);
      const quoteMap = {};
      quotes.forEach(q => { quoteMap[q.symbol] = q; });

      portfolio.holdings = holdings.map(h => {
        const quote = quoteMap[h.symbol.toUpperCase()];
        const currentPrice = quote?.price || h.currentPrice || h.averageCost;
        return {
          ...h,
          currentPrice,
          marketValue: h.quantity * currentPrice,
          name: h.name || quote?.name || h.symbol,
          sector: h.sector || quote?.sector || 'Unknown',
          beta: h.beta || quote?.beta || 1,
        };
      });
    }

    await portfolio.save();
    res.json(portfolio);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Delete a portfolio
 */
exports.deletePortfolio = async (req, res) => {
  try {
    const portfolio = await Portfolio.findByIdAndDelete(req.params.id);
    if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });
    res.json({ message: 'Portfolio deleted successfully' });
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Refresh portfolio prices
 */
exports.refreshPrices = async (req, res) => {
  try {
    const portfolio = await Portfolio.findById(req.params.id);
    if (!portfolio) return res.status(404).json({ error: 'Portfolio not found' });

    const symbols = portfolio.holdings.map(h => h.symbol);
    const quotes = await marketDataService.getMultipleQuotes(symbols);
    const quoteMap = {};
    quotes.forEach(q => { quoteMap[q.symbol] = q; });

    portfolio.holdings.forEach(h => {
      const quote = quoteMap[h.symbol];
      if (quote) {
        h.currentPrice = quote.price;
        h.marketValue = h.quantity * quote.price;
        if (quote.beta) h.beta = quote.beta;
      }
    });

    await portfolio.save();
    await calculateRiskMetrics(portfolio);
    res.json(portfolio);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Calculate and update risk metrics for a portfolio
 */
async function calculateRiskMetrics(portfolio) {
  try {
    const symbols = portfolio.holdings.map(h => h.symbol);
    if (symbols.length === 0) return;

    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const { returns: alignedReturns } = await marketDataService.getAlignedReturns(
      [...symbols, portfolio.benchmarkSymbol], startDate, endDate
    );

    const benchmarkReturns = alignedReturns[alignedReturns.length - 1];
    const assetReturns = alignedReturns.slice(0, -1);
    const weights = portfolio.holdings.map(h => h.weight);

    // Portfolio returns
    const portfolioReturns = [];
    const numDays = assetReturns[0]?.length || 0;
    for (let d = 0; d < numDays; d++) {
      let dayReturn = 0;
      for (let i = 0; i < assetReturns.length; i++) {
        dayReturn += weights[i] * (assetReturns[i][d] || 0);
      }
      portfolioReturns.push(dayReturn);
    }

    // Store daily returns per holding
    portfolio.holdings.forEach((h, i) => {
      h.dailyReturns = assetReturns[i] || [];
      h.volatility = stats.stdDev(h.dailyReturns) * Math.sqrt(252);
      h.beta = stats.beta(h.dailyReturns, benchmarkReturns);
    });

    // Portfolio-level metrics
    const corrMatrix = stats.correlationMatrix(assetReturns);
    const covMatrix = stats.covarianceMatrix(assetReturns);

    portfolio.riskMetrics = {
      portfolioBeta: stats.beta(portfolioReturns, benchmarkReturns),
      portfolioVolatility: stats.stdDev(portfolioReturns) * Math.sqrt(252),
      sharpeRatio: stats.sharpeRatio(portfolioReturns),
      maxDrawdown: stats.maxDrawdown(portfolioReturns.reduce((acc, r) => {
        acc.push((acc.length ? acc[acc.length - 1] : 1) * (1 + r));
        return acc;
      }, [])),
      valueAtRisk95: stats.historicalVaR(portfolioReturns, 0.95, portfolio.totalValue),
      valueAtRisk99: stats.historicalVaR(portfolioReturns, 0.99, portfolio.totalValue),
      conditionalVaR95: stats.conditionalVaR(portfolioReturns, 0.95, portfolio.totalValue),
      expectedShortfall: stats.conditionalVaR(portfolioReturns, 0.95, portfolio.totalValue),
      correlationMatrix: {
        symbols,
        matrix: corrMatrix,
      },
      covarianceMatrix: {
        symbols,
        matrix: covMatrix,
      },
    };

    await portfolio.save();
  } catch (error) {
    console.error('Error calculating risk metrics:', error.message);
  }
}
