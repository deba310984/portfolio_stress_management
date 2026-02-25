/**
 * Market data service using yahoo-finance2.
 * Fetches historical prices, real-time quotes, and computes return series.
 */
const yahooFinance = require('yahoo-finance2').default;
const stats = require('../utils/statistics');

// Suppress yahoo-finance2 validation logs in development
try { yahooFinance.suppressNotices(['yahooSurvey']); } catch (e) { /* newer versions don't have this */ }

/**
 * Fetch historical price data for a symbol
 * @param {string} symbol - Ticker symbol
 * @param {string} period1 - Start date (YYYY-MM-DD)
 * @param {string} period2 - End date (YYYY-MM-DD)
 * @returns {Promise<{dates: string[], prices: number[], volumes: number[]}>}
 */
async function getHistoricalPrices(symbol, period1, period2) {
  try {
    const result = await yahooFinance.historical(symbol, {
      period1,
      period2,
      interval: '1d',
    });

    const dates = result.map(r => r.date.toISOString().split('T')[0]);
    const prices = result.map(r => r.adjClose || r.close);
    const volumes = result.map(r => r.volume);

    return { dates, prices, volumes };
  } catch (error) {
    console.error(`Error fetching historical data for ${symbol}:`, error.message);
    throw new Error(`Failed to fetch historical data for ${symbol}: ${error.message}`);
  }
}

/**
 * Fetch current quote for a symbol
 */
async function getQuote(symbol) {
  try {
    const result = await yahooFinance.quote(symbol);
    return {
      symbol: result.symbol,
      name: result.shortName || result.longName || symbol,
      price: result.regularMarketPrice,
      change: result.regularMarketChange,
      changePercent: result.regularMarketChangePercent,
      volume: result.regularMarketVolume,
      marketCap: result.marketCap,
      sector: result.sector || 'Unknown',
      fiftyTwoWeekHigh: result.fiftyTwoWeekHigh,
      fiftyTwoWeekLow: result.fiftyTwoWeekLow,
      beta: result.beta,
    };
  } catch (error) {
    console.error(`Error fetching quote for ${symbol}:`, error.message);
    return null;
  }
}

/**
 * Fetch quotes for multiple symbols
 */
async function getMultipleQuotes(symbols) {
  const results = await Promise.allSettled(
    symbols.map(s => getQuote(s))
  );
  return results
    .filter(r => r.status === 'fulfilled' && r.value !== null)
    .map(r => r.value);
}

/**
 * Get daily returns for a symbol over a period
 */
async function getDailyReturns(symbol, period1, period2) {
  const { prices } = await getHistoricalPrices(symbol, period1, period2);
  return stats.simpleReturns(prices);
}

/**
 * Get return series for multiple symbols aligned by date
 * Returns arrays of equal length with matching dates
 */
async function getAlignedReturns(symbols, period1, period2) {
  const allData = await Promise.all(
    symbols.map(s => getHistoricalPrices(s, period1, period2))
  );

  // Find common dates
  const dateSets = allData.map(d => new Set(d.dates));
  let commonDates = [...dateSets[0]];
  for (let i = 1; i < dateSets.length; i++) {
    commonDates = commonDates.filter(date => dateSets[i].has(date));
  }
  commonDates.sort();

  // Align prices to common dates and compute returns
  const alignedReturns = allData.map(data => {
    const dateToPrice = {};
    data.dates.forEach((d, i) => { dateToPrice[d] = data.prices[i]; });
    const alignedPrices = commonDates.map(d => dateToPrice[d]);
    return stats.simpleReturns(alignedPrices);
  });

  return { dates: commonDates.slice(1), returns: alignedReturns };
}

/**
 * Historical scenarios data - returns during major market events
 */
const HISTORICAL_EVENTS = {
  'covid_crash_2020': { name: 'COVID-19 Crash', startDate: '2020-02-19', endDate: '2020-03-23' },
  'gfc_2008': { name: '2008 Financial Crisis', startDate: '2008-09-01', endDate: '2009-03-09' },
  'dot_com_bust': { name: 'Dot-Com Bust', startDate: '2000-03-10', endDate: '2002-10-09' },
  'flash_crash_2010': { name: '2010 Flash Crash', startDate: '2010-05-06', endDate: '2010-05-07' },
  'black_monday_1987': { name: 'Black Monday 1987', startDate: '1987-10-14', endDate: '1987-10-20' },
  'taper_tantrum_2013': { name: 'Taper Tantrum 2013', startDate: '2013-05-22', endDate: '2013-06-24' },
  'china_deval_2015': { name: 'China Devaluation 2015', startDate: '2015-08-10', endDate: '2015-08-25' },
  'volmageddon_2018': { name: 'Volmageddon Feb 2018', startDate: '2018-01-29', endDate: '2018-02-09' },
  'q4_2018_selloff': { name: 'Q4 2018 Sell-off', startDate: '2018-10-01', endDate: '2018-12-24' },
  'rate_hike_2022': { name: '2022 Rate Hike Sell-off', startDate: '2022-01-03', endDate: '2022-06-16' },
};

/**
 * Get historical event returns for given symbols
 */
async function getHistoricalEventReturns(symbols, eventKey) {
  const event = HISTORICAL_EVENTS[eventKey];
  if (!event) throw new Error(`Unknown historical event: ${eventKey}`);

  try {
    const allData = await Promise.all(
      symbols.map(s => getHistoricalPrices(s, event.startDate, event.endDate))
    );

    return {
      event,
      returns: allData.map((data, i) => {
        if (data.prices.length < 2) return { symbol: symbols[i], totalReturn: 0 };
        const firstPrice = data.prices[0];
        const lastPrice = data.prices[data.prices.length - 1];
        return {
          symbol: symbols[i],
          totalReturn: (lastPrice - firstPrice) / firstPrice,
          dailyReturns: stats.simpleReturns(data.prices),
          maxDrawdown: stats.maxDrawdown(data.prices),
        };
      }),
    };
  } catch (error) {
    console.error(`Error fetching historical event data:`, error.message);
    throw error;
  }
}

module.exports = {
  getHistoricalPrices,
  getQuote,
  getMultipleQuotes,
  getDailyReturns,
  getAlignedReturns,
  getHistoricalEventReturns,
  HISTORICAL_EVENTS,
};
