/**
 * Statistical utility functions for portfolio risk analysis.
 * Implements core quantitative methods: VaR, CVaR, correlation, covariance,
 * Monte Carlo simulation, distribution fitting, and more.
 */
const ss = require('simple-statistics');

/**
 * Calculate portfolio return from individual holding returns and weights.
 */
function portfolioReturn(weights, returns) {
  return weights.reduce((sum, w, i) => sum + w * returns[i], 0);
}

/**
 * Calculate mean of an array
 */
function mean(arr) {
  if (!arr.length) return 0;
  return arr.reduce((s, v) => s + v, 0) / arr.length;
}

/**
 * Calculate standard deviation
 */
function stdDev(arr) {
  if (arr.length < 2) return 0;
  return ss.standardDeviation(arr);
}

/**
 * Calculate sample variance
 */
function variance(arr) {
  if (arr.length < 2) return 0;
  return ss.sampleVariance(arr);
}

/**
 * Calculate covariance between two arrays
 */
function covariance(arr1, arr2) {
  if (arr1.length !== arr2.length || arr1.length < 2) return 0;
  const mean1 = mean(arr1);
  const mean2 = mean(arr2);
  const n = arr1.length;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    sum += (arr1[i] - mean1) * (arr2[i] - mean2);
  }
  return sum / (n - 1);
}

/**
 * Calculate correlation between two arrays
 */
function correlation(arr1, arr2) {
  if (arr1.length !== arr2.length || arr1.length < 2) return 0;
  return ss.sampleCorrelation(arr1, arr2);
}

/**
 * Build correlation matrix from a matrix of return series
 * @param {number[][]} returnSeries - Array of return arrays, one per asset
 * @returns {number[][]} Correlation matrix
 */
function correlationMatrix(returnSeries) {
  const n = returnSeries.length;
  const matrix = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      if (i === j) {
        matrix[i][j] = 1;
      } else {
        const corr = correlation(returnSeries[i], returnSeries[j]);
        matrix[i][j] = corr;
        matrix[j][i] = corr;
      }
    }
  }
  return matrix;
}

/**
 * Build covariance matrix
 */
function covarianceMatrix(returnSeries) {
  const n = returnSeries.length;
  const matrix = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      const cov = covariance(returnSeries[i], returnSeries[j]);
      matrix[i][j] = cov;
      matrix[j][i] = cov;
    }
  }
  return matrix;
}

/**
 * Calculate Value at Risk (Parametric - normal distribution)
 * @param {number[]} returns - Array of historical returns
 * @param {number} confidenceLevel - e.g. 0.95 or 0.99
 * @param {number} portfolioValue - Current portfolio value
 * @returns {number} VaR (positive number representing loss)
 */
function valueAtRisk(returns, confidenceLevel, portfolioValue) {
  const mu = mean(returns);
  const sigma = stdDev(returns);
  const zScore = ss.probit(confidenceLevel);
  return -(mu - zScore * sigma) * portfolioValue;
}

/**
 * Historical VaR - uses actual historical distribution
 */
function historicalVaR(returns, confidenceLevel, portfolioValue) {
  const sorted = [...returns].sort((a, b) => a - b);
  const index = Math.floor((1 - confidenceLevel) * sorted.length);
  return -sorted[index] * portfolioValue;
}

/**
 * Conditional Value at Risk (Expected Shortfall)
 * Average loss beyond VaR threshold
 */
function conditionalVaR(returns, confidenceLevel, portfolioValue) {
  const sorted = [...returns].sort((a, b) => a - b);
  const cutoffIndex = Math.floor((1 - confidenceLevel) * sorted.length);
  const tailReturns = sorted.slice(0, cutoffIndex + 1);
  if (tailReturns.length === 0) return 0;
  const avgTailLoss = mean(tailReturns);
  return -avgTailLoss * portfolioValue;
}

/**
 * Calculate maximum drawdown from a series of values
 */
function maxDrawdown(values) {
  if (values.length < 2) return 0;
  let peak = values[0];
  let maxDD = 0;
  for (const val of values) {
    if (val > peak) peak = val;
    const dd = (peak - val) / peak;
    if (dd > maxDD) maxDD = dd;
  }
  return maxDD;
}

/**
 * Calculate Sharpe Ratio
 * @param {number[]} returns - Array of returns
 * @param {number} riskFreeRate - Annual risk-free rate (default 0.05)
 */
function sharpeRatio(returns, riskFreeRate = 0.05) {
  const dailyRf = riskFreeRate / 252;
  const excessReturns = returns.map(r => r - dailyRf);
  const avgExcess = mean(excessReturns);
  const sigma = stdDev(excessReturns);
  if (sigma === 0) return 0;
  return (avgExcess / sigma) * Math.sqrt(252); // annualized
}

/**
 * Calculate Beta relative to benchmark
 */
function beta(assetReturns, benchmarkReturns) {
  if (assetReturns.length !== benchmarkReturns.length) return 1;
  const cov = covariance(assetReturns, benchmarkReturns);
  const benchVar = variance(benchmarkReturns);
  if (benchVar === 0) return 1;
  return cov / benchVar;
}

/**
 * Calculate skewness
 */
function skewness(arr) {
  if (arr.length < 3) return 0;
  const n = arr.length;
  const m = mean(arr);
  const s = stdDev(arr);
  if (s === 0) return 0;
  const sum = arr.reduce((acc, x) => acc + Math.pow((x - m) / s, 3), 0);
  return (n / ((n - 1) * (n - 2))) * sum;
}

/**
 * Calculate excess kurtosis
 */
function kurtosis(arr) {
  if (arr.length < 4) return 0;
  const n = arr.length;
  const m = mean(arr);
  const s = stdDev(arr);
  if (s === 0) return 0;
  const sum = arr.reduce((acc, x) => acc + Math.pow((x - m) / s, 4), 0);
  return ((n * (n + 1)) / ((n - 1) * (n - 2) * (n - 3))) * sum
    - (3 * Math.pow(n - 1, 2)) / ((n - 2) * (n - 3));
}

/**
 * Generate normal random number using Box-Muller transform
 */
function normalRandom(mu = 0, sigma = 1) {
  const u1 = Math.random();
  const u2 = Math.random();
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
  return mu + sigma * z;
}

/**
 * Generate t-distributed random number
 * Using the ratio of normal to chi-squared
 */
function tRandom(degreesOfFreedom) {
  const normal = normalRandom();
  let chi2 = 0;
  for (let i = 0; i < degreesOfFreedom; i++) {
    const n = normalRandom();
    chi2 += n * n;
  }
  return normal / Math.sqrt(chi2 / degreesOfFreedom);
}

/**
 * Generate correlated random numbers using Cholesky decomposition
 * @param {number[][]} correlationMatrix - Correlation matrix
 * @param {Function} randomGenerator - Random number generator (normalRandom or tRandom)
 * @returns {number[]} Correlated random numbers
 */
function correlatedRandoms(corrMatrix, randomGenerator = normalRandom) {
  const n = corrMatrix.length;
  // Cholesky decomposition
  const L = choleskyDecomposition(corrMatrix);
  // Generate independent random numbers
  const z = Array.from({ length: n }, () => randomGenerator());
  // Apply correlation via L * z
  const result = Array(n).fill(0);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      result[i] += L[i][j] * z[j];
    }
  }
  return result;
}

/**
 * Cholesky decomposition of a positive definite matrix
 */
function choleskyDecomposition(matrix) {
  const n = matrix.length;
  const L = Array.from({ length: n }, () => Array(n).fill(0));
  for (let i = 0; i < n; i++) {
    for (let j = 0; j <= i; j++) {
      let sum = 0;
      for (let k = 0; k < j; k++) {
        sum += L[i][k] * L[j][k];
      }
      if (i === j) {
        const val = matrix[i][i] - sum;
        L[i][j] = Math.sqrt(Math.max(val, 1e-10)); // floor to avoid negative
      } else {
        L[i][j] = (matrix[i][j] - sum) / L[j][j];
      }
    }
  }
  return L;
}

/**
 * Percentile calculation
 */
function percentile(arr, p) {
  return ss.quantile(arr, p);
}

/**
 * Calculate log returns from price series
 */
function logReturns(prices) {
  const returns = [];
  for (let i = 1; i < prices.length; i++) {
    if (prices[i - 1] > 0) {
      returns.push(Math.log(prices[i] / prices[i - 1]));
    }
  }
  return returns;
}

/**
 * Calculate simple returns from price series
 */
function simpleReturns(prices) {
  const returns = [];
  for (let i = 1; i < prices.length; i++) {
    if (prices[i - 1] > 0) {
      returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
    }
  }
  return returns;
}

/**
 * EWMA (Exponentially Weighted Moving Average) volatility
 */
function ewmaVolatility(returns, lambda = 0.94) {
  if (returns.length < 2) return 0;
  let varianceEstimate = variance(returns);
  for (let i = 1; i < returns.length; i++) {
    varianceEstimate = lambda * varianceEstimate + (1 - lambda) * returns[i] * returns[i];
  }
  return Math.sqrt(varianceEstimate);
}

/**
 * Create distribution buckets for histogram
 */
function createDistributionBuckets(values, numBuckets = 50) {
  if (!values.length) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const bucketSize = (max - min) / numBuckets;
  const buckets = [];
  for (let i = 0; i < numBuckets; i++) {
    const rangeStart = min + i * bucketSize;
    const rangeEnd = min + (i + 1) * bucketSize;
    const count = values.filter(v => v >= rangeStart && (i === numBuckets - 1 ? v <= rangeEnd : v < rangeEnd)).length;
    buckets.push({
      rangeStart,
      rangeEnd,
      count,
      frequency: count / values.length,
    });
  }
  return buckets;
}

module.exports = {
  portfolioReturn,
  mean,
  stdDev,
  variance,
  covariance,
  correlation,
  correlationMatrix,
  covarianceMatrix,
  valueAtRisk,
  historicalVaR,
  conditionalVaR,
  maxDrawdown,
  sharpeRatio,
  beta,
  skewness,
  kurtosis,
  normalRandom,
  tRandom,
  correlatedRandoms,
  choleskyDecomposition,
  percentile,
  logReturns,
  simpleReturns,
  ewmaVolatility,
  createDistributionBuckets,
};
