/**
 * Report Generation Service
 * Generates PDF and CSV reports for stress test results
 */
const PDFDocument = require('pdfkit');
const { Parser: CsvParser } = require('json2csv');

class ReportService {

  /**
   * Generate a PDF report for stress test results
   * @param {Object} result - Populated stress test result
   * @param {Object} portfolio - Portfolio document
   * @param {Object} scenario - Scenario document
   * @returns {Buffer} PDF buffer
   */
  generatePDFReport(result, portfolio, scenario) {
    return new Promise((resolve, reject) => {
      try {
        const doc = new PDFDocument({ margin: 50, size: 'A4' });
        const buffers = [];

        doc.on('data', chunk => buffers.push(chunk));
        doc.on('end', () => resolve(Buffer.concat(buffers)));
        doc.on('error', reject);

        // Title Page
        doc.fontSize(24).font('Helvetica-Bold')
          .text('Portfolio Stress Test Report', { align: 'center' });
        doc.moveDown(0.5);
        doc.fontSize(12).font('Helvetica')
          .text(`Generated: ${new Date().toLocaleDateString()}`, { align: 'center' });
        doc.moveDown(2);

        // Portfolio Summary
        doc.fontSize(16).font('Helvetica-Bold').text('Portfolio Summary');
        doc.moveDown(0.5);
        this._addLine(doc);
        doc.fontSize(10).font('Helvetica');
        doc.text(`Portfolio: ${portfolio.name}`);
        doc.text(`Description: ${portfolio.description || 'N/A'}`);
        doc.text(`Total Value: $${this._formatNumber(result.summary.originalPortfolioValue)}`);
        doc.text(`Number of Holdings: ${portfolio.holdings.length}`);
        doc.text(`Cash Position: $${this._formatNumber(portfolio.cash)}`);
        doc.moveDown(1);

        // Holdings Table
        doc.fontSize(14).font('Helvetica-Bold').text('Holdings');
        doc.moveDown(0.5);
        this._addLine(doc);
        doc.fontSize(8).font('Helvetica');

        const holdingHeaders = ['Symbol', 'Name', 'Weight', 'Value', 'Beta'];
        this._addTableRow(doc, holdingHeaders, [60, 150, 60, 80, 60], true);

        portfolio.holdings.forEach(h => {
          this._addTableRow(doc, [
            h.symbol,
            (h.name || '').substring(0, 25),
            `${(h.weight * 100).toFixed(1)}%`,
            `$${this._formatNumber(h.marketValue)}`,
            (h.beta || 1).toFixed(2),
          ], [60, 150, 60, 80, 60]);
        });
        doc.moveDown(1);

        // Scenario Description
        doc.fontSize(14).font('Helvetica-Bold').text('Stress Scenario');
        doc.moveDown(0.5);
        this._addLine(doc);
        doc.fontSize(10).font('Helvetica');
        doc.text(`Scenario: ${scenario.name}`);
        doc.text(`Category: ${scenario.category}`);
        doc.text(`Severity: ${scenario.severity}`);
        doc.text(`Description: ${scenario.description || 'N/A'}`);
        if (scenario.shocks?.length) {
          doc.moveDown(0.3);
          doc.font('Helvetica-Bold').text('Applied Shocks:');
          doc.font('Helvetica');
          scenario.shocks.forEach(s => {
            doc.text(`  • ${s.factor}: ${s.magnitude > 0 ? '+' : ''}${s.magnitude}% (${s.shockType})`);
          });
        }
        doc.moveDown(1);

        // Results Summary
        doc.addPage();
        doc.fontSize(16).font('Helvetica-Bold').text('Stress Test Results');
        doc.moveDown(0.5);
        this._addLine(doc);
        doc.fontSize(10).font('Helvetica');

        const summary = result.summary;
        const pnlColor = summary.totalPnL >= 0 ? 'green' : 'red';

        doc.text(`Original Portfolio Value: $${this._formatNumber(summary.originalPortfolioValue)}`);
        doc.text(`Stressed Portfolio Value: $${this._formatNumber(summary.stressedPortfolioValue)}`);
        doc.fillColor(pnlColor)
          .text(`Total P&L: $${this._formatNumber(summary.totalPnL)} (${summary.totalPnLPercent?.toFixed(2)}%)`)
          .fillColor('black');
        doc.text(`Worst Holding Loss: $${this._formatNumber(summary.worstCaseLoss)}`);
        doc.text(`Best Holding Gain: $${this._formatNumber(summary.bestCaseGain)}`);
        doc.moveDown(1);

        // Stressed Risk Metrics
        if (result.stressedRiskMetrics) {
          doc.fontSize(14).font('Helvetica-Bold').text('Stressed Risk Metrics');
          doc.moveDown(0.5);
          this._addLine(doc);
          doc.fontSize(10).font('Helvetica');
          const rm = result.stressedRiskMetrics;
          doc.text(`Value at Risk (95%): $${this._formatNumber(rm.valueAtRisk95)}`);
          doc.text(`Value at Risk (99%): $${this._formatNumber(rm.valueAtRisk99)}`);
          doc.text(`Conditional VaR (95%): $${this._formatNumber(rm.conditionalVaR95)}`);
          doc.text(`Expected Shortfall: $${this._formatNumber(rm.expectedShortfall)}`);
          doc.text(`Max Drawdown: ${(rm.maxDrawdown * 100)?.toFixed(2)}%`);
          doc.text(`Stressed Volatility: ${(rm.stressedVolatility * 100)?.toFixed(2)}%`);
          doc.moveDown(1);
        }

        // Per-Holding Results
        doc.fontSize(14).font('Helvetica-Bold').text('Per-Holding Results');
        doc.moveDown(0.5);
        this._addLine(doc);
        doc.fontSize(8).font('Helvetica');

        const resultHeaders = ['Symbol', 'Original', 'Stressed', 'P&L', 'P&L %', 'Contribution'];
        this._addTableRow(doc, resultHeaders, [50, 70, 70, 70, 50, 70], true);

        (result.holdingResults || []).forEach(hr => {
          this._addTableRow(doc, [
            hr.symbol,
            `$${this._formatNumber(hr.originalValue)}`,
            `$${this._formatNumber(hr.stressedValue)}`,
            `$${this._formatNumber(hr.pnl)}`,
            `${hr.pnlPercent?.toFixed(2)}%`,
            `${hr.contribution?.toFixed(2)}%`,
          ], [50, 70, 70, 70, 50, 70]);
        });
        doc.moveDown(1);

        // Monte Carlo Results (if applicable)
        if (result.monteCarloResults) {
          doc.addPage();
          doc.fontSize(16).font('Helvetica-Bold').text('Monte Carlo Simulation Results');
          doc.moveDown(0.5);
          this._addLine(doc);
          doc.fontSize(10).font('Helvetica');
          const mc = result.monteCarloResults;
          doc.text(`Simulation Paths: ${this._formatNumber(mc.simulationPaths)}`);
          doc.text(`Mean Return: ${(mc.meanReturn * 100)?.toFixed(4)}%`);
          doc.text(`Standard Deviation: ${(mc.stdDeviation * 100)?.toFixed(4)}%`);
          doc.text(`Skewness: ${mc.skewness?.toFixed(4)}`);
          doc.text(`Kurtosis: ${mc.kurtosis?.toFixed(4)}`);
          doc.moveDown(0.5);
          doc.font('Helvetica-Bold').text('Return Percentiles:');
          doc.font('Helvetica');
          if (mc.percentiles) {
            Object.entries(mc.percentiles).forEach(([key, val]) => {
              doc.text(`  ${key}: ${(val * 100)?.toFixed(4)}%`);
            });
          }
          if (mc.tailRiskMetrics) {
            doc.moveDown(0.5);
            doc.font('Helvetica-Bold').text('Tail Risk:');
            doc.font('Helvetica');
            doc.text(`  Left Tail Probability (>10% loss): ${(mc.tailRiskMetrics.leftTailProbability * 100)?.toFixed(2)}%`);
            doc.text(`  Right Tail Probability (>10% gain): ${(mc.tailRiskMetrics.rightTailProbability * 100)?.toFixed(2)}%`);
          }
        }

        // Factor Decomposition
        if (result.factorDecomposition) {
          doc.moveDown(1);
          doc.fontSize(14).font('Helvetica-Bold').text('Risk Factor Decomposition');
          doc.moveDown(0.5);
          this._addLine(doc);
          doc.fontSize(10).font('Helvetica');
          const fd = result.factorDecomposition;
          doc.text(`Market Risk: ${fd.marketRisk?.toFixed(1)}%`);
          doc.text(`Sector Risk: ${fd.sectorRisk?.toFixed(1)}%`);
          doc.text(`Idiosyncratic Risk: ${fd.idiosyncraticRisk?.toFixed(1)}%`);
          doc.text(`Interest Rate Risk: ${fd.interestRateRisk?.toFixed(1)}%`);
          doc.text(`Credit Risk: ${fd.creditRisk?.toFixed(1)}%`);
        }

        // Disclaimer
        doc.addPage();
        doc.fontSize(14).font('Helvetica-Bold').text('Disclaimer');
        doc.moveDown(0.5);
        doc.fontSize(8).font('Helvetica').fillColor('gray');
        doc.text(
          'This stress test report is generated for informational and educational purposes only. ' +
          'Past performance and historical scenarios do not guarantee future results. ' +
          'The models used involve simplifying assumptions and may not capture all sources of risk. ' +
          'This report should not be construed as investment advice. Always consult with a qualified ' +
          'financial advisor before making investment decisions.',
          { align: 'justify' }
        );

        doc.end();
      } catch (error) {
        reject(error);
      }
    });
  }

  /**
   * Generate CSV report
   */
  generateCSVReport(result) {
    const holdingData = (result.holdingResults || []).map(hr => ({
      Symbol: hr.symbol,
      Name: hr.name,
      'Original Value': hr.originalValue?.toFixed(2),
      'Stressed Value': hr.stressedValue?.toFixed(2),
      'P&L ($)': hr.pnl?.toFixed(2),
      'P&L (%)': hr.pnlPercent?.toFixed(4),
      'Contribution (%)': hr.contribution?.toFixed(4),
      Weight: hr.weight?.toFixed(4),
    }));

    const parser = new CsvParser();
    return parser.parse(holdingData);
  }

  /**
   * Generate summary JSON report
   */
  generateSummaryReport(result, portfolio, scenario) {
    return {
      reportDate: new Date().toISOString(),
      portfolio: {
        name: portfolio.name,
        totalValue: portfolio.totalValue,
        holdingCount: portfolio.holdings.length,
      },
      scenario: {
        name: scenario.name,
        category: scenario.category,
        severity: scenario.severity,
      },
      results: {
        summary: result.summary,
        stressedRiskMetrics: result.stressedRiskMetrics,
        holdingResults: result.holdingResults,
        monteCarloResults: result.monteCarloResults ? {
          simulationPaths: result.monteCarloResults.simulationPaths,
          meanReturn: result.monteCarloResults.meanReturn,
          stdDeviation: result.monteCarloResults.stdDeviation,
          percentiles: result.monteCarloResults.percentiles,
          tailRiskMetrics: result.monteCarloResults.tailRiskMetrics,
        } : null,
        factorDecomposition: result.factorDecomposition,
      },
      executionTime: result.executionTime,
    };
  }

  // ==================== PDF Helpers ====================

  _addLine(doc) {
    doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke('#cccccc');
    doc.moveDown(0.5);
  }

  _addTableRow(doc, cells, widths, isHeader = false) {
    const y = doc.y;
    if (isHeader) {
      doc.font('Helvetica-Bold');
    }
    let x = 50;
    cells.forEach((cell, i) => {
      doc.text(String(cell), x, y, { width: widths[i], continued: false });
      x += widths[i];
    });
    if (isHeader) {
      doc.font('Helvetica');
      doc.moveDown(0.2);
      doc.moveTo(50, doc.y).lineTo(545, doc.y).stroke('#eeeeee');
    }
    doc.moveDown(0.3);
  }

  _formatNumber(num) {
    if (num === undefined || num === null || isNaN(num)) return '0.00';
    return Number(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
}

module.exports = new ReportService();
