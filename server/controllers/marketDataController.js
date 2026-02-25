const marketDataService = require('../services/marketDataService');

/**
 * Get historical prices for a symbol
 */
exports.getHistoricalPrices = async (req, res) => {
  try {
    const { symbol } = req.params;
    const { period1, period2 } = req.query;

    const endDate = period2 || new Date().toISOString().split('T')[0];
    const startDate = period1 || new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const data = await marketDataService.getHistoricalPrices(symbol, startDate, endDate);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Get a quote
 */
exports.getQuote = async (req, res) => {
  try {
    const quote = await marketDataService.getQuote(req.params.symbol);
    if (!quote) return res.status(404).json({ error: 'Symbol not found' });
    res.json(quote);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Get multiple quotes
 */
exports.getMultipleQuotes = async (req, res) => {
  try {
    const { symbols } = req.query;
    if (!symbols) return res.status(400).json({ error: 'Provide comma-separated symbols' });

    const symbolList = symbols.split(',').map(s => s.trim().toUpperCase());
    const quotes = await marketDataService.getMultipleQuotes(symbolList);
    res.json(quotes);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};

/**
 * Get aligned returns for multiple symbols
 */
exports.getAlignedReturns = async (req, res) => {
  try {
    const { symbols, period1, period2 } = req.query;
    if (!symbols) return res.status(400).json({ error: 'Provide comma-separated symbols' });

    const symbolList = symbols.split(',').map(s => s.trim().toUpperCase());
    const endDate = period2 || new Date().toISOString().split('T')[0];
    const startDate = period1 || new Date(Date.now() - 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    const data = await marketDataService.getAlignedReturns(symbolList, startDate, endDate);
    res.json(data);
  } catch (error) {
    res.status(500).json({ error: { message: error.message } });
  }
};
