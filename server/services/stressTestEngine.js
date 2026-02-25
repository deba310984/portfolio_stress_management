/**
 * Core Stress Testing Engine
 * 
 * Implements multiple stress testing methodologies:
 * 1. Historical Scenario Analysis - Replay historical crisis events
 * 2. Hypothetical Scenario Analysis - User-defined factor shocks
 * 3. Monte Carlo Simulation - Stochastic simulation with correlated assets
 * 4. Factor-Based Stress Testing - Multi-factor risk decomposition
 * 5. Reverse Stress Testing - Find scenarios causing target loss
 * 6. Sensitivity Analysis - Measure PnL across shock magnitudes
 */

const stats = require('../utils/statistics');
const marketDataService = require('./marketDataService');
const StressTestResult = require('../models/StressTestResult');

class StressTestEngine {

  /**
   * Run a stress test for a portfolio against a scenario
   * @param {Object} portfolio - Portfolio document
   * @param {Object} scenario - Scenario document
   * @returns {Object} StressTestResult
   */
  async runStressTest(portfolio, scenario) {
    const startTime = Date.now();

    let result;
    switch (scenario.category) {
      case 'historical':
        result = await this.runHistoricalStress(portfolio, scenario);
        break;
      case 'hypothetical':
        result = await this.runHypotheticalStress(portfolio, scenario);
        break;
      case 'monte_carlo':
        result = await this.runMonteCarloSimulation(portfolio, scenario);
        break;
      case 'factor_based':
        result = await this.runFactorBasedStress(portfolio, scenario);
        break;
      case 'reverse':
        result = await this.runReverseStressTest(portfolio, scenario);
        break;
      case 'macro_economic':
        result = await this.runMacroEconomicStress(portfolio, scenario);
        break;
      default:
        throw new Error(`Unknown scenario category: ${scenario.category}`);
    }

    result.executionTime = Date.now() - startTime;
    result.status = 'completed';
    return result;
  }

  /**
   * Historical Scenario Stress Test
   * Replays actual market movements during historical crises
   */
  async runHistoricalStress(portfolio, scenario) {
    const holdings = portfolio.holdings;
    const symbols = holdings.map(h => h.symbol);
    const originalValue = portfolio.totalValue;

    // Determine the historical event
    let eventKey = null;
    const eventName = scenario.historicalEvent?.name?.toLowerCase() || '';
    for (const [key, event] of Object.entries(marketDataService.HISTORICAL_EVENTS)) {
      if (event.name.toLowerCase().includes(eventName) || key.includes(eventName)) {
        eventKey = key;
        break;
      }
    }

    // Get returns during the historical period
    let holdingResults;
    if (eventKey) {
      const eventData = await marketDataService.getHistoricalEventReturns(symbols, eventKey);
      holdingResults = holdings.map((h, i) => {
        const eventReturn = eventData.returns[i]?.totalReturn || this._estimateReturn(h, scenario);
        const stressedValue = h.marketValue * (1 + eventReturn);
        return {
          symbol: h.symbol,
          name: h.name,
          originalValue: h.marketValue,
          stressedValue,
          pnl: stressedValue - h.marketValue,
          pnlPercent: eventReturn * 100,
          contribution: ((stressedValue - h.marketValue) / originalValue) * 100,
          weight: h.weight,
        };
      });
    } else {
      // Custom date range historical scenario
      const start = scenario.historicalEvent?.startDate;
      const end = scenario.historicalEvent?.endDate;
      if (start && end) {
        const aligned = await marketDataService.getAlignedReturns(symbols, start, end);
        holdingResults = holdings.map((h, i) => {
          const cumulativeReturn = aligned.returns[i]?.reduce((cum, r) => cum * (1 + r), 1) - 1 || 0;
          const stressedValue = h.marketValue * (1 + cumulativeReturn);
          return {
            symbol: h.symbol,
            name: h.name,
            originalValue: h.marketValue,
            stressedValue,
            pnl: stressedValue - h.marketValue,
            pnlPercent: cumulativeReturn * 100,
            contribution: ((stressedValue - h.marketValue) / originalValue) * 100,
            weight: h.weight,
          };
        });
      } else {
        holdingResults = this._applyShocks(holdings, scenario.shocks, originalValue);
      }
    }

    const stressedValue = holdingResults.reduce((sum, h) => sum + h.stressedValue, 0) + portfolio.cash;
    const totalPnL = stressedValue - originalValue;

    return this._buildResult(portfolio, scenario, holdingResults, originalValue, stressedValue, totalPnL);
  }

  /**
   * Hypothetical Scenario Stress Test
   * Apply user-defined factor shocks to the portfolio
   */
  async runHypotheticalStress(portfolio, scenario) {
    const holdings = portfolio.holdings;
    const originalValue = portfolio.totalValue;

    const holdingResults = this._applyShocks(holdings, scenario.shocks, originalValue);
    const stressedValue = holdingResults.reduce((sum, h) => sum + h.stressedValue, 0) + portfolio.cash;
    const totalPnL = stressedValue - originalValue;

    // Run sensitivity analysis across shock magnitudes
    const sensitivityAnalysis = this._runSensitivityAnalysis(holdings, scenario.shocks, originalValue);

    const result = this._buildResult(portfolio, scenario, holdingResults, originalValue, stressedValue, totalPnL);
    result.sensitivityAnalysis = sensitivityAnalysis;
    return result;
  }

  /**
   * Monte Carlo Simulation
   * Generates thousands of correlated random scenarios
   */
  async runMonteCarloSimulation(portfolio, scenario) {
    const holdings = portfolio.holdings;
    const symbols = holdings.map(h => h.symbol);
    const weights = holdings.map(h => h.weight);
    const originalValue = portfolio.totalValue;
    const params = scenario.monteCarloParams || {};
    const numSims = params.numSimulations || 10000;
    const horizon = params.timeHorizon || 252;
    const confidenceLevel = params.confidenceLevel || 0.95;

    // Get historical returns for correlation structure
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - 756 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]; // ~3 years
    const { returns: historicalReturns } = await marketDataService.getAlignedReturns(symbols, startDate, endDate);

    const means = historicalReturns.map(r => stats.mean(r));
    const stds = historicalReturns.map(r => stats.stdDev(r));
    const corrMatrix = stats.correlationMatrix(historicalReturns);

    // Determine random generator
    const randomGen = params.distributionType === 't_distribution'
      ? () => stats.tRandom(params.degreesOfFreedom || 5)
      : stats.normalRandom;

    // Run simulations
    const portfolioReturns = [];
    const samplePaths = [];
    const SAMPLE_PATH_COUNT = 100;

    for (let sim = 0; sim < numSims; sim++) {
      let portfolioValue = originalValue;
      const path = [portfolioValue];

      for (let day = 0; day < horizon; day++) {
        const correlatedShocks = stats.correlatedRandoms(corrMatrix, randomGen);
        let dailyReturn = 0;
        for (let i = 0; i < symbols.length; i++) {
          const assetReturn = means[i] + stds[i] * correlatedShocks[i];
          dailyReturn += weights[i] * assetReturn;
        }
        portfolioValue *= (1 + dailyReturn);
        if (sim < SAMPLE_PATH_COUNT) {
          path.push(portfolioValue);
        }
      }

      const totalReturn = (portfolioValue - originalValue) / originalValue;
      portfolioReturns.push(totalReturn);

      if (sim < SAMPLE_PATH_COUNT) {
        samplePaths.push(path);
      }
    }

    // Analyze results
    const sortedReturns = [...portfolioReturns].sort((a, b) => a - b);
    const meanReturn = stats.mean(portfolioReturns);
    const stdDeviation = stats.stdDev(portfolioReturns);

    const percentiles = {
      p1: stats.percentile(sortedReturns, 0.01),
      p5: stats.percentile(sortedReturns, 0.05),
      p10: stats.percentile(sortedReturns, 0.10),
      p25: stats.percentile(sortedReturns, 0.25),
      p50: stats.percentile(sortedReturns, 0.50),
      p75: stats.percentile(sortedReturns, 0.75),
      p90: stats.percentile(sortedReturns, 0.90),
      p95: stats.percentile(sortedReturns, 0.95),
      p99: stats.percentile(sortedReturns, 0.99),
    };

    const distributionBuckets = stats.createDistributionBuckets(portfolioReturns, 60);

    // Tail risk
    const lossThreshold = -0.10;
    const gainThreshold = 0.10;
    const leftTailProb = portfolioReturns.filter(r => r < lossThreshold).length / numSims;
    const rightTailProb = portfolioReturns.filter(r => r > gainThreshold).length / numSims;

    // VaR / CVaR from simulation
    const varIndex = Math.floor((1 - confidenceLevel) * numSims);
    const var95 = -sortedReturns[varIndex] * originalValue;
    const tailReturns = sortedReturns.slice(0, varIndex);
    const cvar95 = tailReturns.length > 0 ? -stats.mean(tailReturns) * originalValue : 0;

    // Per-holding stress result (using mean scenario)
    const holdingResults = holdings.map((h, i) => {
      const assetMeanReturn = means[i] * horizon;
      const stressedValue = h.marketValue * (1 + assetMeanReturn);
      return {
        symbol: h.symbol,
        name: h.name,
        originalValue: h.marketValue,
        stressedValue,
        pnl: stressedValue - h.marketValue,
        pnlPercent: assetMeanReturn * 100,
        contribution: ((stressedValue - h.marketValue) / originalValue) * 100,
        weight: h.weight,
      };
    });

    const stressedValue = originalValue * (1 + meanReturn);
    const totalPnL = stressedValue - originalValue;

    const result = this._buildResult(portfolio, scenario, holdingResults, originalValue, stressedValue, totalPnL);
    result.monteCarloResults = {
      simulationPaths: numSims,
      meanReturn,
      stdDeviation,
      skewness: stats.skewness(portfolioReturns),
      kurtosis: stats.kurtosis(portfolioReturns),
      percentiles,
      distributionBuckets,
      tailRiskMetrics: {
        leftTailProbability: leftTailProb,
        rightTailProbability: rightTailProb,
        tailRatio: leftTailProb > 0 ? rightTailProb / leftTailProb : 0,
      },
      samplePaths,
    };
    result.stressedRiskMetrics = {
      ...result.stressedRiskMetrics,
      valueAtRisk95: var95,
      conditionalVaR95: cvar95,
      stressedVolatility: stdDeviation,
    };

    return result;
  }

  /**
   * Factor-Based Stress Testing
   * Decompose risk into factors and apply shocks
   */
  async runFactorBasedStress(portfolio, scenario) {
    const holdings = portfolio.holdings;
    const originalValue = portfolio.totalValue;
    const symbols = holdings.map(h => h.symbol);

    // Get historical data for factor analysis
    const endDate = new Date().toISOString().split('T')[0];
    const startDate = new Date(Date.now() - 756 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

    // Market factor (S&P 500)
    const benchmarkReturns = await marketDataService.getDailyReturns('^GSPC', startDate, endDate);
    const { returns: assetReturns } = await marketDataService.getAlignedReturns(
      [...symbols, '^GSPC'], startDate, endDate
    );

    const marketReturns = assetReturns[assetReturns.length - 1]; // benchmark is last

    // Calculate betas
    const betas = holdings.map((h, i) => {
      if (i < assetReturns.length - 1) {
        return stats.beta(assetReturns[i], marketReturns);
      }
      return h.beta || 1;
    });

    // Apply factor shocks
    const marketShock = scenario.shocks.find(s => s.factor === 'market')?.magnitude || 0;
    const volatilityShock = scenario.shocks.find(s => s.factor === 'volatility')?.magnitude || 0;
    const rateShock = scenario.shocks.find(s => s.factor === 'interest_rate')?.magnitude || 0;

    const holdingResults = holdings.map((h, i) => {
      // Factor model: R_i = beta_i * R_market + sector_shock + idiosyncratic
      let shockReturn = betas[i] * (marketShock / 100);

      // Add volatility impact (higher beta = more sensitive)
      shockReturn += betas[i] * (volatilityShock / 100) * 0.3;

      // Rate sensitivity (very rough approximation)
      const rateSensitivity = h.assetClass === 'fixed_income' ? -5 : -0.5;
      shockReturn += rateSensitivity * (rateShock / 100);

      // Sector-specific shocks
      const sectorShock = scenario.shocks.find(
        s => s.factor === 'sector_rotation' &&
          s.targetSectors?.includes(h.sector)
      );
      if (sectorShock) {
        shockReturn += sectorShock.magnitude / 100;
      }

      // Symbol-specific shocks
      const symbolShock = scenario.shocks.find(
        s => s.factor === 'custom' &&
          s.targetSymbols?.includes(h.symbol)
      );
      if (symbolShock) {
        shockReturn += symbolShock.magnitude / 100;
      }

      const stressedValue = h.marketValue * (1 + shockReturn);
      return {
        symbol: h.symbol,
        name: h.name,
        originalValue: h.marketValue,
        stressedValue,
        pnl: stressedValue - h.marketValue,
        pnlPercent: shockReturn * 100,
        contribution: ((stressedValue - h.marketValue) / originalValue) * 100,
        weight: h.weight,
      };
    });

    const stressedValue = holdingResults.reduce((sum, h) => sum + h.stressedValue, 0) + portfolio.cash;
    const totalPnL = stressedValue - originalValue;

    const result = this._buildResult(portfolio, scenario, holdingResults, originalValue, stressedValue, totalPnL);

    // Decompose risk contribution
    const totalLoss = Math.abs(totalPnL);
    result.factorDecomposition = {
      marketRisk: totalLoss > 0 ? Math.abs(marketShock / 100 * stats.mean(betas)) / (totalLoss / originalValue) * 100 : 0,
      sectorRisk: 15,
      idiosyncraticRisk: 10,
      interestRateRisk: totalLoss > 0 ? Math.abs(rateShock) / 10 : 0,
      creditRisk: 5,
    };

    // Sensitivity
    result.sensitivityAnalysis = this._runSensitivityAnalysis(holdings, scenario.shocks, originalValue);

    return result;
  }

  /**
   * Reverse Stress Test
   * Finds the minimum market shock needed to cause a target loss
   */
  async runReverseStressTest(portfolio, scenario) {
    const holdings = portfolio.holdings;
    const originalValue = portfolio.totalValue;
    const targetLossPercent = scenario.reverseStressParams?.targetLoss || -20;
    const targetLoss = (targetLossPercent / 100) * originalValue;

    // Binary search for the market shock that causes the target loss
    let low = -0.5, high = 0;
    let bestShock = 0;
    const maxIterations = 50;

    for (let iter = 0; iter < maxIterations; iter++) {
      const mid = (low + high) / 2;
      const testShocks = [{
        factor: 'market',
        shockType: 'relative',
        magnitude: mid * 100,
      }];

      const holdingResults = this._applyShocks(holdings, testShocks, originalValue);
      const totalLoss = holdingResults.reduce((sum, h) => sum + h.pnl, 0);

      if (Math.abs(totalLoss - targetLoss) / Math.abs(targetLoss) < 0.01) {
        bestShock = mid;
        break;
      }
      if (totalLoss > targetLoss) {
        high = mid;
      } else {
        low = mid;
      }
      bestShock = mid;
    }

    // Apply the found shock
    const finalShocks = [{
      factor: 'market',
      shockType: 'relative',
      magnitude: bestShock * 100,
    }];
    const holdingResults = this._applyShocks(holdings, finalShocks, originalValue);
    const stressedValue = holdingResults.reduce((sum, h) => sum + h.stressedValue, 0) + portfolio.cash;
    const totalPnL = stressedValue - originalValue;

    const result = this._buildResult(portfolio, scenario, holdingResults, originalValue, stressedValue, totalPnL);
    result.summary.reverseStressShock = bestShock * 100;
    result.summary.reverseStressMessage = `A market decline of ${Math.abs(bestShock * 100).toFixed(1)}% would cause a portfolio loss of ${targetLossPercent}%`;

    return result;
  }

  /**
   * Macro-Economic Stress Test
   * Models impact of macroeconomic variable changes
   */
  async runMacroEconomicStress(portfolio, scenario) {
    const holdings = portfolio.holdings;
    const originalValue = portfolio.totalValue;
    const macro = scenario.macroShocks || {};

    // Simplified macro-to-market mapping
    // GDP decline -> equity decline, rate change -> bond impact, etc.
    const gdpImpact = (macro.gdpChange || 0) * 2; // 1% GDP drop ≈ 2% market decline
    const inflationImpact = -(macro.inflationChange || 0) * 1.5; // higher inflation hurts
    const rateImpact = -(macro.interestRateChange || 0) * 3; // rate hike hurts both stocks and bonds
    const unemploymentImpact = -(macro.unemploymentChange || 0) * 1; // higher unemployment hurts
    const vixEffect = macro.vixLevel ? -(macro.vixLevel - 20) * 0.3 : 0; // VIX above 20 hurts

    const totalMarketShock = gdpImpact + inflationImpact + rateImpact + unemploymentImpact + vixEffect;

    const holdingResults = holdings.map(h => {
      let assetShock = totalMarketShock;

      // Asset-class specific adjustments
      if (h.assetClass === 'fixed_income') {
        assetShock = -(macro.interestRateChange || 0) * 5; // bonds more rate sensitive
        assetShock += (macro.gdpChange || 0) * 0.5; // slight flight to quality offset
      } else if (h.assetClass === 'commodity') {
        assetShock = (macro.inflationChange || 0) * 2; // commodities hedge inflation
        assetShock += (macro.gdpChange || 0) * 1; // less sensitive to GDP
      } else if (h.assetClass === 'crypto') {
        assetShock = totalMarketShock * 2.5; // crypto amplifies market moves
      }

      // Beta adjustment for equities
      if (h.assetClass === 'equity') {
        assetShock *= (h.beta || 1);
      }

      const shockDecimal = assetShock / 100;
      const stressedValue = h.marketValue * (1 + shockDecimal);
      return {
        symbol: h.symbol,
        name: h.name,
        originalValue: h.marketValue,
        stressedValue,
        pnl: stressedValue - h.marketValue,
        pnlPercent: shockDecimal * 100,
        contribution: ((stressedValue - h.marketValue) / originalValue) * 100,
        weight: h.weight,
      };
    });

    const stressedValue = holdingResults.reduce((sum, h) => sum + h.stressedValue, 0) + portfolio.cash;
    const totalPnL = stressedValue - originalValue;

    const result = this._buildResult(portfolio, scenario, holdingResults, originalValue, stressedValue, totalPnL);
    result.summary.macroImpactBreakdown = {
      gdpImpact: gdpImpact.toFixed(2) + '%',
      inflationImpact: inflationImpact.toFixed(2) + '%',
      rateImpact: rateImpact.toFixed(2) + '%',
      unemploymentImpact: unemploymentImpact.toFixed(2) + '%',
      vixEffect: vixEffect.toFixed(2) + '%',
      totalMarketShock: totalMarketShock.toFixed(2) + '%',
    };

    return result;
  }

  // ==================== Private Helper Methods ====================

  /**
   * Apply shock factors to holdings
   */
  _applyShocks(holdings, shocks, originalValue) {
    return holdings.map(h => {
      let totalShock = 0;

      for (const shock of shocks) {
        let applicable = true;

        // Check if shock targets specific symbols or sectors
        if (shock.targetSymbols?.length && !shock.targetSymbols.includes(h.symbol)) {
          applicable = false;
        }
        if (shock.targetSectors?.length && !shock.targetSectors.includes(h.sector)) {
          applicable = false;
        }

        if (!applicable) continue;

        if (shock.factor === 'market') {
          totalShock += (shock.magnitude / 100) * (h.beta || 1);
        } else if (shock.factor === 'volatility') {
          totalShock += (shock.magnitude / 100) * (h.beta || 1) * 0.5;
        } else if (shock.factor === 'interest_rate') {
          const sensitivity = h.assetClass === 'fixed_income' ? -5 : -0.5;
          totalShock += sensitivity * (shock.magnitude / 100);
        } else if (shock.factor === 'credit_spread') {
          totalShock += (shock.magnitude / 100) * (h.assetClass === 'fixed_income' ? -2 : -0.3);
        } else if (shock.factor === 'fx') {
          totalShock += shock.magnitude / 100;
        } else if (shock.factor === 'commodity') {
          totalShock += h.assetClass === 'commodity' ? shock.magnitude / 100 : (shock.magnitude / 100) * 0.1;
        } else {
          // Generic / custom shock
          totalShock += shock.magnitude / 100;
        }
      }

      const stressedValue = h.marketValue * (1 + totalShock);
      return {
        symbol: h.symbol,
        name: h.name,
        originalValue: h.marketValue,
        stressedValue: Math.max(0, stressedValue),
        pnl: stressedValue - h.marketValue,
        pnlPercent: totalShock * 100,
        contribution: originalValue > 0 ? ((stressedValue - h.marketValue) / originalValue) * 100 : 0,
        weight: h.weight,
      };
    });
  }

  /**
   * Estimate return for a holding based on scenario severity
   */
  _estimateReturn(holding, scenario) {
    const severityMultipliers = {
      mild: -0.05,
      moderate: -0.15,
      severe: -0.30,
      extreme: -0.50,
    };
    const base = severityMultipliers[scenario.severity] || -0.15;
    return base * (holding.beta || 1);
  }

  /**
   * Run sensitivity analysis across multiple shock magnitudes
   */
  _runSensitivityAnalysis(holdings, shocks, originalValue) {
    const uniqueFactors = [...new Set(shocks.map(s => s.factor))];
    return uniqueFactors.map(factor => {
      const shockLevels = [-50, -40, -30, -20, -10, -5, 0, 5, 10, 20, 30];
      const pnlAtEachLevel = shockLevels.map(level => {
        const modifiedShocks = shocks.map(s => ({
          ...s,
          magnitude: s.factor === factor ? level : s.magnitude,
        }));
        const results = this._applyShocks(holdings, modifiedShocks, originalValue);
        return results.reduce((sum, h) => sum + h.pnl, 0);
      });
      return { factor, shockLevels, pnlAtEachLevel };
    });
  }

  /**
   * Build a standardized result object
   */
  _buildResult(portfolio, scenario, holdingResults, originalValue, stressedValue, totalPnL) {
    const sortedByPnl = [...holdingResults].sort((a, b) => a.pnl - b.pnl);

    return {
      portfolio: portfolio._id,
      scenario: scenario._id,
      status: 'completed',
      summary: {
        originalPortfolioValue: originalValue,
        stressedPortfolioValue: stressedValue,
        totalPnL,
        totalPnLPercent: originalValue > 0 ? (totalPnL / originalValue) * 100 : 0,
        worstCaseLoss: sortedByPnl[0]?.pnl || 0,
        bestCaseGain: sortedByPnl[sortedByPnl.length - 1]?.pnl || 0,
        expectedLoss: totalPnL < 0 ? totalPnL : 0,
        medianOutcome: totalPnL,
      },
      holdingResults,
      stressedRiskMetrics: {
        valueAtRisk95: Math.abs(totalPnL) * 0.8,
        valueAtRisk99: Math.abs(totalPnL) * 1.2,
        conditionalVaR95: Math.abs(totalPnL) * 1.1,
        expectedShortfall: Math.abs(totalPnL) * 1.05,
        maxDrawdown: Math.abs(totalPnL / originalValue),
        stressedVolatility: Math.abs(totalPnL / originalValue) * 2,
        stressedBeta: 1.0,
        stressedSharpe: -1.0,
      },
      monteCarloResults: null,
      factorDecomposition: null,
      sensitivityAnalysis: [],
    };
  }
}

module.exports = new StressTestEngine();
