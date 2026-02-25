import { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { stressTestApi, reportApi } from '../api';
import { Loading, StatCard, formatCurrency, formatPercent, formatNumber, Badge, severityColor, categoryLabel } from '../components/common/Shared';
import PnLWaterfall from '../components/charts/PnLWaterfall';
import MonteCarloFan from '../components/charts/MonteCarloFan';
import DistributionChart from '../components/charts/DistributionChart';
import SensitivityChart from '../components/charts/SensitivityChart';
import RiskDecomposition from '../components/charts/RiskDecomposition';
import { Download, FileText } from 'lucide-react';
import toast from 'react-hot-toast';

export default function StressTestDetail() {
  const { id } = useParams();
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('summary');

  useEffect(() => {
    async function load() {
      try {
        const res = await stressTestApi.getById(id);
        setResult(res.data);
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [id]);

  const downloadPDF = async () => {
    try {
      const res = await reportApi.downloadPDF(id);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = `stress-test-report-${id}.pdf`;
      link.click();
      window.URL.revokeObjectURL(url);
      toast.success('PDF downloaded!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const downloadCSV = async () => {
    try {
      const res = await reportApi.downloadCSV(id);
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.download = `stress-test-results-${id}.csv`;
      link.click();
      window.URL.revokeObjectURL(url);
      toast.success('CSV downloaded!');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) return <Loading text="Loading results..." />;
  if (!result) return <p>Result not found</p>;

  const s = result.summary || {};
  const rm = result.stressedRiskMetrics || {};
  const mc = result.monteCarloResults;
  const scenario = result.scenario || {};
  const portfolio = result.portfolio || {};

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Stress Test Results</h1>
          <p className="page-subtitle">
            <Badge type="info">{categoryLabel(scenario.category)}</Badge>{' '}
            <Badge type={severityColor(scenario.severity)}>{scenario.severity}</Badge>{' '}
            {scenario.name} — {portfolio.name}
          </p>
        </div>
        <div className="btn-group">
          <button className="btn btn-secondary" onClick={downloadCSV}>
            <FileText /> CSV
          </button>
          <button className="btn btn-primary" onClick={downloadPDF}>
            <Download /> PDF Report
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="stat-grid">
        <StatCard label="Original Value" value={formatCurrency(s.originalPortfolioValue)} />
        <StatCard label="Stressed Value" value={formatCurrency(s.stressedPortfolioValue)} />
        <StatCard
          label="Total P&L"
          value={formatCurrency(s.totalPnL)}
          change={formatPercent(s.totalPnLPercent)}
          positive={s.totalPnL >= 0}
        />
        <StatCard label="VaR (95%)" value={formatCurrency(rm.valueAtRisk95)} positive={false} />
        <StatCard label="CVaR (95%)" value={formatCurrency(rm.conditionalVaR95)} positive={false} />
        <StatCard label="Max Drawdown" value={formatPercent(-(rm.maxDrawdown || 0) * 100)} positive={false} />
        <StatCard label="Stressed Vol" value={formatPercent((rm.stressedVolatility || 0) * 100)} />
        <StatCard label="Execution Time" value={`${((result.executionTime || 0) / 1000).toFixed(1)}s`} />
      </div>

      {/* Reverse stress message */}
      {s.reverseStressMessage && (
        <div className="card mb-2" style={{ borderColor: 'var(--warning)' }}>
          <p style={{ color: 'var(--warning)', fontWeight: 600 }}>{s.reverseStressMessage}</p>
        </div>
      )}

      {/* Macro breakdown */}
      {s.macroImpactBreakdown && (
        <div className="card mb-2">
          <h3 className="card-title mb-1">Macro Impact Breakdown</h3>
          <div className="stat-grid">
            {Object.entries(s.macroImpactBreakdown).map(([key, val]) => (
              <div key={key} className="stat-card">
                <div className="stat-label">{key.replace(/([A-Z])/g, ' $1')}</div>
                <div className="stat-value">{val}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="tabs">
        <button className={`tab ${activeTab === 'summary' ? 'active' : ''}`} onClick={() => setActiveTab('summary')}>P&L Waterfall</button>
        <button className={`tab ${activeTab === 'holdings' ? 'active' : ''}`} onClick={() => setActiveTab('holdings')}>Holding Details</button>
        {mc && <button className={`tab ${activeTab === 'montecarlo' ? 'active' : ''}`} onClick={() => setActiveTab('montecarlo')}>Monte Carlo</button>}
        {result.sensitivityAnalysis?.length > 0 && <button className={`tab ${activeTab === 'sensitivity' ? 'active' : ''}`} onClick={() => setActiveTab('sensitivity')}>Sensitivity</button>}
        {result.factorDecomposition && <button className={`tab ${activeTab === 'factors' ? 'active' : ''}`} onClick={() => setActiveTab('factors')}>Risk Factors</button>}
      </div>

      {/* Tab Content */}
      {activeTab === 'summary' && (
        <div className="card">
          <h3 className="card-title mb-1">P&L by Holding</h3>
          <PnLWaterfall holdingResults={result.holdingResults} />
        </div>
      )}

      {activeTab === 'holdings' && (
        <div className="card">
          <h3 className="card-title mb-1">Per-Holding Stress Results</h3>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Name</th>
                  <th>Weight</th>
                  <th>Original</th>
                  <th>Stressed</th>
                  <th>P&L ($)</th>
                  <th>P&L (%)</th>
                  <th>Contribution</th>
                </tr>
              </thead>
              <tbody>
                {(result.holdingResults || [])
                  .sort((a, b) => a.pnl - b.pnl)
                  .map((h, i) => (
                    <tr key={i}>
                      <td style={{ fontWeight: 600, color: 'var(--primary-light)' }}>{h.symbol}</td>
                      <td>{h.name}</td>
                      <td>{formatPercent((h.weight || 0) * 100, 1)}</td>
                      <td>{formatCurrency(h.originalValue)}</td>
                      <td>{formatCurrency(h.stressedValue)}</td>
                      <td style={{ color: h.pnl >= 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                        {formatCurrency(h.pnl)}
                      </td>
                      <td style={{ color: h.pnlPercent >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                        {formatPercent(h.pnlPercent)}
                      </td>
                      <td>{formatPercent(h.contribution)}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'montecarlo' && mc && (
        <div>
          {/* MC Stats */}
          <div className="stat-grid">
            <StatCard label="Simulations" value={formatNumber(mc.simulationPaths, 0)} />
            <StatCard label="Mean Return" value={formatPercent(mc.meanReturn * 100, 4)} positive={mc.meanReturn >= 0} />
            <StatCard label="Std Deviation" value={formatPercent(mc.stdDeviation * 100, 4)} />
            <StatCard label="Skewness" value={formatNumber(mc.skewness, 4)} />
            <StatCard label="Kurtosis" value={formatNumber(mc.kurtosis, 4)} />
            <StatCard label="Left Tail Prob" value={formatPercent((mc.tailRiskMetrics?.leftTailProbability || 0) * 100)} positive={false} />
          </div>

          <div className="grid-2">
            <div className="card">
              <h3 className="card-title mb-1">Simulation Fan Chart</h3>
              <MonteCarloFan samplePaths={mc.samplePaths} originalValue={s.originalPortfolioValue} />
            </div>
            <div className="card">
              <h3 className="card-title mb-1">Return Distribution</h3>
              <DistributionChart distributionBuckets={mc.distributionBuckets} percentiles={mc.percentiles} />
            </div>
          </div>

          {/* Percentiles */}
          <div className="card mt-2">
            <h3 className="card-title mb-1">Return Percentiles</h3>
            <div className="stat-grid">
              {mc.percentiles && Object.entries(mc.percentiles).map(([key, val]) => (
                <div key={key} className="stat-card">
                  <div className="stat-label">{key.toUpperCase()}</div>
                  <div className={`stat-value ${val >= 0 ? 'positive' : 'negative'}`}>
                    {formatPercent(val * 100, 2)}
                  </div>
                  <div className="stat-change">{formatCurrency(val * s.originalPortfolioValue)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'sensitivity' && (
        <div className="card">
          <h3 className="card-title mb-1">Sensitivity Analysis</h3>
          <SensitivityChart sensitivityData={result.sensitivityAnalysis} />
        </div>
      )}

      {activeTab === 'factors' && (
        <div className="card">
          <h3 className="card-title mb-1">Risk Factor Decomposition</h3>
          <RiskDecomposition factorDecomposition={result.factorDecomposition} />
        </div>
      )}
    </div>
  );
}
