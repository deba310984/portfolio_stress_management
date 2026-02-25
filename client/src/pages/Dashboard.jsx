import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { portfolioApi, stressTestApi, scenarioApi } from '../api';
import { Loading, StatCard, formatCurrency, formatPercent, Badge, severityColor } from '../components/common/Shared';
import { TrendingDown, Briefcase, FlaskConical, Zap } from 'lucide-react';

export default function Dashboard() {
  const [portfolios, setPortfolios] = useState([]);
  const [results, setResults] = useState([]);
  const [scenarios, setScenarios] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [portRes, testRes, scenRes] = await Promise.all([
          portfolioApi.getAll(),
          stressTestApi.getAll(),
          scenarioApi.getAll(),
        ]);
        setPortfolios(portRes.data);
        setResults(testRes.data);
        setScenarios(scenRes.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  if (loading) return <Loading text="Loading dashboard..." />;

  const totalValue = portfolios.reduce((s, p) => s + (p.totalValue || 0), 0);
  const completedTests = results.filter(r => r.status === 'completed');
  const worstResult = completedTests.length
    ? completedTests.reduce((worst, r) =>
      (r.summary?.totalPnLPercent < worst.summary?.totalPnLPercent) ? r : worst
    , completedTests[0])
    : null;

  const avgPnL = completedTests.length
    ? completedTests.reduce((s, r) => s + (r.summary?.totalPnLPercent || 0), 0) / completedTests.length
    : 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">Portfolio stress testing overview</p>
        </div>
      </div>

      <div className="stat-grid">
        <StatCard
          label="Total Portfolio Value"
          value={formatCurrency(totalValue)}
        />
        <StatCard
          label="Portfolios"
          value={portfolios.length}
        />
        <StatCard
          label="Scenarios Available"
          value={scenarios.length}
        />
        <StatCard
          label="Tests Completed"
          value={completedTests.length}
        />
        <StatCard
          label="Avg Stress P&L"
          value={formatPercent(avgPnL)}
          positive={avgPnL >= 0}
        />
        <StatCard
          label="Worst Stress Result"
          value={worstResult ? formatPercent(worstResult.summary?.totalPnLPercent) : 'N/A'}
          positive={false}
        />
      </div>

      <div className="grid-2">
        {/* Recent Portfolios */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <Briefcase style={{ width: 16, height: 16, display: 'inline', marginRight: 8 }} />
              Portfolios
            </h3>
            <Link to="/portfolios" className="btn btn-sm btn-secondary">View All</Link>
          </div>
          {portfolios.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No portfolios yet. Create one to get started.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Holdings</th>
                  <th>Value</th>
                </tr>
              </thead>
              <tbody>
                {portfolios.slice(0, 5).map(p => (
                  <tr key={p._id}>
                    <td><Link to={`/portfolios/${p._id}`}>{p.name}</Link></td>
                    <td>{p.holdings?.length || 0}</td>
                    <td>{formatCurrency(p.totalValue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Recent Test Results */}
        <div className="card">
          <div className="card-header">
            <h3 className="card-title">
              <FlaskConical style={{ width: 16, height: 16, display: 'inline', marginRight: 8 }} />
              Recent Stress Tests
            </h3>
            <Link to="/stress-tests" className="btn btn-sm btn-secondary">View All</Link>
          </div>
          {completedTests.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem' }}>No stress tests run yet.</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>Portfolio</th>
                  <th>Scenario</th>
                  <th>P&L</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {completedTests.slice(0, 5).map(r => (
                  <tr key={r._id}>
                    <td>{r.portfolio?.name || 'N/A'}</td>
                    <td><Link to={`/stress-tests/${r._id}`}>{r.scenario?.name || 'N/A'}</Link></td>
                    <td style={{ color: r.summary?.totalPnL >= 0 ? 'var(--success)' : 'var(--danger)' }}>
                      {formatCurrency(r.summary?.totalPnL)} ({formatPercent(r.summary?.totalPnLPercent)})
                    </td>
                    <td><Badge type="success">Completed</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card mt-2">
        <h3 className="card-title mb-1">Quick Actions</h3>
        <div className="btn-group">
          <Link to="/portfolios" className="btn btn-primary">
            <Briefcase /> Create Portfolio
          </Link>
          <Link to="/scenarios" className="btn btn-secondary">
            <Zap /> Design Scenario
          </Link>
          <Link to="/stress-tests" className="btn btn-secondary">
            <FlaskConical /> Run Stress Test
          </Link>
        </div>
      </div>
    </div>
  );
}
