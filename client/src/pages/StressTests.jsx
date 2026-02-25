import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { portfolioApi, scenarioApi, stressTestApi } from '../api';
import { Loading, EmptyState, Badge, formatCurrency, formatPercent, severityColor, categoryLabel } from '../components/common/Shared';
import { FlaskConical, Play, Trash2, Eye, GitCompare } from 'lucide-react';
import toast from 'react-hot-toast';

export default function StressTests() {
  const [portfolios, setPortfolios] = useState([]);
  const [scenarios, setScenarios] = useState([]);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPortfolio, setSelectedPortfolio] = useState('');
  const [selectedScenarios, setSelectedScenarios] = useState([]);
  const [running, setRunning] = useState(false);
  const [compareIds, setCompareIds] = useState([]);
  const [comparison, setComparison] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    async function load() {
      try {
        const [pRes, sRes, rRes] = await Promise.all([
          portfolioApi.getAll(),
          scenarioApi.getAll(),
          stressTestApi.getAll(),
        ]);
        setPortfolios(pRes.data);
        setScenarios(sRes.data);
        setResults(rRes.data);
        if (pRes.data.length) setSelectedPortfolio(pRes.data[0]._id);
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const toggleScenario = (id) => {
    setSelectedScenarios(prev =>
      prev.includes(id) ? prev.filter(s => s !== id) : [...prev, id]
    );
  };

  const runTests = async () => {
    if (!selectedPortfolio) return toast.error('Select a portfolio');
    if (!selectedScenarios.length) return toast.error('Select at least one scenario');

    setRunning(true);
    try {
      if (selectedScenarios.length === 1) {
        const res = await stressTestApi.run(selectedPortfolio, selectedScenarios[0]);
        toast.success('Stress test completed!');
        navigate(`/stress-tests/${res.data._id}`);
      } else {
        await stressTestApi.runBatch(selectedPortfolio, selectedScenarios);
        toast.success(`${selectedScenarios.length} stress tests completed!`);
        const rRes = await stressTestApi.getAll();
        setResults(rRes.data);
        setSelectedScenarios([]);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRunning(false);
    }
  };

  const toggleCompare = (id) => {
    setCompareIds(prev =>
      prev.includes(id) ? prev.filter(c => c !== id) : [...prev, id]
    );
  };

  const runCompare = async () => {
    if (compareIds.length < 2) return toast.error('Select at least 2 results');
    try {
      const res = await stressTestApi.compare(compareIds);
      setComparison(res.data);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const deleteResult = async (id) => {
    try {
      await stressTestApi.delete(id);
      setResults(prev => prev.filter(r => r._id !== id));
      toast.success('Deleted');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) return <Loading />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Stress Tests</h1>
          <p className="page-subtitle">Run and analyze portfolio stress tests</p>
        </div>
      </div>

      {/* Run Panel */}
      <div className="card mb-2">
        <h3 className="card-title mb-1">Run Stress Test</h3>
        <div className="form-row" style={{ alignItems: 'end' }}>
          <div className="form-group">
            <label className="form-label">Portfolio</label>
            <select className="form-select" value={selectedPortfolio} onChange={e => setSelectedPortfolio(e.target.value)}>
              <option value="">Select portfolio...</option>
              {portfolios.map(p => (
                <option key={p._id} value={p._id}>{p.name} ({formatCurrency(p.totalValue)})</option>
              ))}
            </select>
          </div>
          <div>
            <button
              className="btn btn-primary"
              onClick={runTests}
              disabled={running || !selectedPortfolio || !selectedScenarios.length}
            >
              <Play /> {running ? 'Running...' : `Run ${selectedScenarios.length || ''} Test${selectedScenarios.length !== 1 ? 's' : ''}`}
            </button>
          </div>
        </div>

        {/* Scenario Selection */}
        <div style={{ marginTop: '1rem', maxHeight: '300px', overflow: 'auto' }}>
          <table>
            <thead>
              <tr>
                <th style={{ width: 40 }}></th>
                <th>Scenario</th>
                <th>Category</th>
                <th>Severity</th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map(s => (
                <tr key={s._id} style={{ cursor: 'pointer' }} onClick={() => toggleScenario(s._id)}>
                  <td>
                    <input type="checkbox" checked={selectedScenarios.includes(s._id)} onChange={() => toggleScenario(s._id)} />
                  </td>
                  <td style={{ fontWeight: 500 }}>{s.name}</td>
                  <td><Badge type="info">{categoryLabel(s.category)}</Badge></td>
                  <td><Badge type={severityColor(s.severity)}>{s.severity}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Results */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Results ({results.length})</h3>
          {compareIds.length >= 2 && (
            <button className="btn btn-sm btn-secondary" onClick={runCompare}>
              <GitCompare /> Compare ({compareIds.length})
            </button>
          )}
        </div>

        {results.length === 0 ? (
          <EmptyState icon={FlaskConical} title="No results yet" description="Run a stress test to see results" />
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 40 }}></th>
                  <th>Portfolio</th>
                  <th>Scenario</th>
                  <th>Category</th>
                  <th>P&L</th>
                  <th>P&L %</th>
                  <th>VaR 95%</th>
                  <th>Time</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {results.map(r => (
                  <tr key={r._id}>
                    <td>
                      <input type="checkbox" checked={compareIds.includes(r._id)} onChange={() => toggleCompare(r._id)} />
                    </td>
                    <td>{r.portfolio?.name || 'N/A'}</td>
                    <td style={{ fontWeight: 500 }}>{r.scenario?.name || 'N/A'}</td>
                    <td><Badge type="info">{categoryLabel(r.scenario?.category)}</Badge></td>
                    <td style={{ color: r.summary?.totalPnL >= 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                      {formatCurrency(r.summary?.totalPnL)}
                    </td>
                    <td style={{ color: r.summary?.totalPnLPercent >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                      {formatPercent(r.summary?.totalPnLPercent)}
                    </td>
                    <td style={{ color: 'var(--danger)' }}>{formatCurrency(r.stressedRiskMetrics?.valueAtRisk95)}</td>
                    <td>{r.executionTime ? `${(r.executionTime / 1000).toFixed(1)}s` : '-'}</td>
                    <td>
                      <div className="btn-group">
                        <Link to={`/stress-tests/${r._id}`} className="btn-icon" title="View Details">
                          <Eye style={{ width: 14, height: 14 }} />
                        </Link>
                        <button className="btn-icon" onClick={() => deleteResult(r._id)} title="Delete">
                          <Trash2 style={{ width: 14, height: 14 }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Comparison */}
      {comparison && (
        <div className="card mt-2">
          <h3 className="card-title mb-1">Scenario Comparison</h3>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Scenario</th>
                  <th>Severity</th>
                  <th>Original</th>
                  <th>Stressed</th>
                  <th>P&L</th>
                  <th>P&L %</th>
                  <th>VaR 95%</th>
                  <th>Max DD</th>
                </tr>
              </thead>
              <tbody>
                {comparison.map((c, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight: 500 }}>{c.scenario}</td>
                    <td><Badge type={severityColor(c.severity)}>{c.severity}</Badge></td>
                    <td>{formatCurrency(c.originalValue)}</td>
                    <td>{formatCurrency(c.stressedValue)}</td>
                    <td style={{ color: c.totalPnL >= 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                      {formatCurrency(c.totalPnL)}
                    </td>
                    <td style={{ color: c.totalPnLPercent >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                      {formatPercent(c.totalPnLPercent)}
                    </td>
                    <td>{formatCurrency(c.var95)}</td>
                    <td>{formatPercent(-(c.maxDrawdown || 0) * 100)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
