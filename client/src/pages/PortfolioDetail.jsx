import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { portfolioApi } from '../api';
import { Loading, StatCard, formatCurrency, formatPercent, formatNumber, Badge } from '../components/common/Shared';
import PortfolioAllocation from '../components/charts/PortfolioAllocation';
import { RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';

export default function PortfolioDetail() {
  const { id } = useParams();
  const [portfolio, setPortfolio] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const res = await portfolioApi.getById(id);
      setPortfolio(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [id]);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      const res = await portfolioApi.refreshPrices(id);
      setPortfolio(res.data);
      toast.success('Prices refreshed!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) return <Loading />;
  if (!portfolio) return <p>Portfolio not found</p>;

  const rm = portfolio.riskMetrics || {};

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">{portfolio.name}</h1>
          <p className="page-subtitle">{portfolio.description || 'No description'}</p>
        </div>
        <div className="btn-group">
          <button className="btn btn-secondary" onClick={handleRefresh} disabled={refreshing}>
            <RefreshCw style={{ animation: refreshing ? 'spin 1s linear infinite' : 'none' }} />
            {refreshing ? 'Refreshing...' : 'Refresh Prices'}
          </button>
          <Link to="/stress-tests" className="btn btn-primary">Run Stress Test</Link>
        </div>
      </div>

      <div className="stat-grid">
        <StatCard label="Total Value" value={formatCurrency(portfolio.totalValue)} />
        <StatCard label="Cash" value={formatCurrency(portfolio.cash)} />
        <StatCard label="Portfolio Beta" value={formatNumber(rm.portfolioBeta)} />
        <StatCard label="Annualized Vol" value={formatPercent((rm.portfolioVolatility || 0) * 100)} />
        <StatCard label="Sharpe Ratio" value={formatNumber(rm.sharpeRatio)} />
        <StatCard label="Max Drawdown" value={formatPercent(-(rm.maxDrawdown || 0) * 100)} positive={false} />
        <StatCard label="VaR 95%" value={formatCurrency(rm.valueAtRisk95)} positive={false} />
        <StatCard label="CVaR 95%" value={formatCurrency(rm.conditionalVaR95)} positive={false} />
      </div>

      <div className="grid-2">
        {/* Holdings Table */}
        <div className="card">
          <h3 className="card-title mb-1">Holdings ({portfolio.holdings.length})</h3>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Symbol</th>
                  <th>Name</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Value</th>
                  <th>Weight</th>
                  <th>Beta</th>
                  <th>Sector</th>
                </tr>
              </thead>
              <tbody>
                {portfolio.holdings.map((h, i) => (
                  <tr key={i}>
                    <td style={{ fontWeight: 600, color: 'var(--primary-light)' }}>{h.symbol}</td>
                    <td>{h.name}</td>
                    <td>{h.quantity}</td>
                    <td>{formatCurrency(h.currentPrice)}</td>
                    <td>{formatCurrency(h.marketValue)}</td>
                    <td>{formatPercent(h.weight * 100, 1)}</td>
                    <td>{(h.beta || 1).toFixed(2)}</td>
                    <td><Badge type="info">{h.sector}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Allocation Chart */}
        <div className="card">
          <h3 className="card-title mb-1">Sector Allocation</h3>
          <PortfolioAllocation holdings={portfolio.holdings} />
        </div>
      </div>
    </div>
  );
}
