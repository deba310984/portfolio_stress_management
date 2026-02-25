import { useState, useEffect } from 'react';
import { portfolioApi, mlApi } from '../api';
import { Loading, EmptyState, StatCard, Badge, formatPercent, formatCurrency } from '../components/common/Shared';
import { Brain, TrendingUp, Activity, BarChart3, Zap } from 'lucide-react';
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  ScatterChart, Scatter, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend,
  ResponsiveContainer, Cell, PieChart, Pie,
} from 'recharts';
import toast from 'react-hot-toast';

const TABS = [
  { id: 'optimize', label: 'Portfolio Optimization', icon: TrendingUp },
  { id: 'predict', label: 'Return Prediction', icon: Brain },
  { id: 'regimes', label: 'Market Regimes', icon: Activity },
  { id: 'factors', label: 'Factor Analysis (PCA)', icon: BarChart3 },
  { id: 'volatility', label: 'Volatility Forecast', icon: Zap },
];

const COLORS = ['#6366f1', '#22d3ee', '#f59e0b', '#10b981', '#ef4444', '#8b5cf6', '#f97316', '#14b8a6'];

export default function MLInsights() {
  const [portfolios, setPortfolios] = useState([]);
  const [selectedPortfolio, setSelectedPortfolio] = useState('');
  const [activeTab, setActiveTab] = useState('optimize');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState({});
  const [mlHealthy, setMlHealthy] = useState(null);

  useEffect(() => {
    portfolioApi.getAll().then(r => setPortfolios(r.data)).catch(() => {});
    mlApi.health().then(() => setMlHealthy(true)).catch(() => setMlHealthy(false));
  }, []);

  const symbols = portfolios.find(p => p._id === selectedPortfolio)?.holdings?.map(h => h.symbol) || [];

  const runAnalysis = async () => {
    if (!selectedPortfolio || symbols.length === 0) {
      toast.error('Select a portfolio first');
      return;
    }
    setLoading(true);
    try {
      let res;
      switch (activeTab) {
        case 'optimize':
          res = await mlApi.optimize({ symbols });
          break;
        case 'predict':
          res = await mlApi.predict({ symbols, horizon: 5, model: 'random_forest' });
          break;
        case 'regimes':
          res = await mlApi.regimes({ symbol: 'SPY', nRegimes: 3 });
          break;
        case 'factors':
          res = await mlApi.factors({ symbols });
          break;
        case 'volatility':
          res = await mlApi.volatility({ symbols, horizon: 21 });
          break;
      }
      setResults(prev => ({ ...prev, [activeTab]: res.data }));
      toast.success('Analysis complete!');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">ML Insights</h1>
          <p className="page-subtitle">
            Machine learning powered analytics &mdash; powered by Python (scikit-learn, HMM, PCA)
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {mlHealthy === true && <Badge type="success">ML Service Online</Badge>}
          {mlHealthy === false && <Badge type="danger">ML Service Offline</Badge>}
          {mlHealthy === null && <Badge type="warning">Checking...</Badge>}
        </div>
      </div>

      {/* Controls */}
      <div className="card" style={{ marginBottom: 24, display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
        <select
          className="input"
          style={{ maxWidth: 300 }}
          value={selectedPortfolio}
          onChange={e => setSelectedPortfolio(e.target.value)}
        >
          <option value="">Select a portfolio...</option>
          {portfolios.map(p => (
            <option key={p._id} value={p._id}>{p.name} ({p.holdings?.length} assets)</option>
          ))}
        </select>
        <button className="btn btn-primary" onClick={runAnalysis} disabled={loading || !selectedPortfolio}>
          {loading ? 'Analyzing...' : 'Run Analysis'}
        </button>
      </div>

      {/* Tabs */}
      <div className="tabs" style={{ marginBottom: 24 }}>
        {TABS.map(tab => (
          <button
            key={tab.id}
            className={`tab ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            <tab.icon size={16} /> {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {loading ? <Loading /> : (
        <>
          {activeTab === 'optimize' && <OptimizationResults data={results.optimize} symbols={symbols} />}
          {activeTab === 'predict' && <PredictionResults data={results.predict} />}
          {activeTab === 'regimes' && <RegimeResults data={results.regimes} />}
          {activeTab === 'factors' && <FactorResults data={results.factors} />}
          {activeTab === 'volatility' && <VolatilityResults data={results.volatility} />}
        </>
      )}
    </div>
  );
}

/* ====================== OPTIMIZATION TAB ====================== */
function OptimizationResults({ data, symbols }) {
  if (!data) return <EmptyState icon={TrendingUp} title="Run Portfolio Optimization" description="Click 'Run Analysis' to compute the Efficient Frontier using Markowitz Mean-Variance optimization. This finds the optimal asset weights that maximize return for a given risk level." />;

  const frontier = data.frontier || [];
  const maxSharpe = data.maxSharpe;
  const minVar = data.minVariance;

  const pieData = symbols.map((s, i) => ({
    name: s,
    value: Math.round((maxSharpe?.weightsBySymbol?.[s] || 0) * 1000) / 10,
  })).filter(d => d.value > 0.1);

  return (
    <div>
      <div className="stats-grid">
        <StatCard label="Max Sharpe Return" value={formatPercent(maxSharpe?.stats?.return)} />
        <StatCard label="Max Sharpe Volatility" value={formatPercent(maxSharpe?.stats?.volatility)} />
        <StatCard label="Max Sharpe Ratio" value={maxSharpe?.stats?.sharpe?.toFixed(2)} />
        <StatCard label="Min Variance Vol" value={formatPercent(minVar?.stats?.volatility)} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 24, marginTop: 24 }}>
        <div className="card">
          <h3 style={{ marginBottom: 16 }}>Efficient Frontier</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 12 }}>
            Each point is an optimal portfolio. The curve shows the best possible return for each risk level.
          </p>
          <ResponsiveContainer width="100%" height={350}>
            <ScatterChart>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="volatility" name="Risk (Volatility)" tick={{ fill: '#94a3b8' }}
                tickFormatter={v => (v * 100).toFixed(1) + '%'} label={{ value: 'Risk (Volatility)', fill: '#94a3b8', position: 'bottom' }} />
              <YAxis dataKey="return" name="Expected Return" tick={{ fill: '#94a3b8' }}
                tickFormatter={v => (v * 100).toFixed(1) + '%'} label={{ value: 'Return', fill: '#94a3b8', angle: -90, position: 'left' }} />
              <Tooltip formatter={v => (v * 100).toFixed(2) + '%'} contentStyle={{ background: '#1e293b', border: '1px solid #334155' }} />
              <Scatter data={frontier} fill="#6366f1" fillOpacity={0.7} />
              {maxSharpe?.stats && (
                <Scatter data={[maxSharpe.stats]} fill="#10b981" shape="star" legendType="star" name="Max Sharpe" />
              )}
              {minVar?.stats && (
                <Scatter data={[minVar.stats]} fill="#f59e0b" shape="diamond" legendType="diamond" name="Min Variance" />
              )}
              <Legend />
            </ScatterChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 16 }}>Optimal Weights (Max Sharpe)</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 12 }}>
            How much to allocate to each asset to maximize risk-adjusted return.
          </p>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90}
                label={({ name, value }) => `${name} ${value}%`} labelLine={true}>
                {pieData.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={v => v + '%'} contentStyle={{ background: '#1e293b', border: '1px solid #334155' }} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ marginTop: 12 }}>
            {symbols.map(s => (
              <div key={s} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', fontSize: 13 }}>
                <span>{s}</span>
                <span style={{ fontWeight: 600 }}>{((maxSharpe?.weightsBySymbol?.[s] || 0) * 100).toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ====================== PREDICTION TAB ====================== */
function PredictionResults({ data }) {
  if (!data) return <EmptyState icon={Brain} title="Run Return Prediction" description="Uses Random Forest / Gradient Boosting to predict future returns. Features include momentum, volatility, RSI, and Bollinger Bands. Model accuracy validated with TimeSeriesSplit cross-validation." />;

  const symbols = Object.keys(data).filter(k => !data[k].error);

  return (
    <div>
      {symbols.map(symbol => {
        const d = data[symbol];
        const featureData = (d.topFeatures || []).map(f => ({
          name: f.name.replace(`${symbol}_`, ''),
          importance: Math.round(f.importance * 1000) / 10,
        }));

        return (
          <div key={symbol} className="card" style={{ marginBottom: 24 }}>
            <h3 style={{ marginBottom: 12 }}>{symbol}</h3>
            <div className="stats-grid">
              <StatCard label={`Predicted ${d.horizon}-Day Return`}
                value={formatPercent(d.predictedReturn)}
                subtitle={d.predictedReturn >= 0 ? 'Bullish' : 'Bearish'} />
              <StatCard label="95% Confidence Interval"
                value={`${formatPercent(d.confidenceInterval?.[0])} to ${formatPercent(d.confidenceInterval?.[1])}`} />
              <StatCard label="Model R² (avg CV)"
                value={d.avgR2?.toFixed(3)}
                subtitle={d.avgR2 > 0.05 ? 'Predictive' : 'Weak signal'} />
              <StatCard label="RMSE (avg CV)"
                value={(d.avgRMSE * 100)?.toFixed(2) + '%'} />
            </div>

            {featureData.length > 0 && (
              <div style={{ marginTop: 16 }}>
                <h4 style={{ marginBottom: 8 }}>Top Features (What Drives the Prediction)</h4>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={featureData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis type="number" tick={{ fill: '#94a3b8' }} tickFormatter={v => v + '%'} />
                    <YAxis type="category" dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} width={120} />
                    <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155' }} formatter={v => v + '%'} />
                    <Bar dataKey="importance" fill="#6366f1" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/* ====================== REGIME TAB ====================== */
function RegimeResults({ data }) {
  if (!data) return <EmptyState icon={Activity} title="Run Regime Detection" description="Uses Hidden Markov Models (HMM) to detect bull/bear/neutral market regimes. The model identifies hidden states from observable returns and volatility, then forecasts regime probabilities for the next 30 days." />;

  const regimeColors = { bull: '#10b981', neutral: '#f59e0b', bear: '#ef4444' };
  const regimes = data.regimes || [];
  const forecast = data.forecast || [];
  const timeline = data.timeline || [];

  const forecastData = forecast.map(f => ({
    day: f.day,
    ...Object.fromEntries(Object.entries(f.probabilities).map(([k, v]) => [k, Math.round(v * 100)])),
  }));

  const timelineData = timeline.map((t, i) => ({
    index: i,
    return: Math.round(t.return * 10000) / 100,
    regime: t.regime,
    ...Object.fromEntries(Object.entries(t.probabilities).map(([k, v]) => [k, Math.round(v * 100)])),
  }));

  return (
    <div>
      <div className="stats-grid">
        <StatCard label="Current Regime"
          value={<Badge type={data.currentRegime === 'bull' ? 'success' : data.currentRegime === 'bear' ? 'danger' : 'warning'}>
            {data.currentRegime?.toUpperCase()}
          </Badge>} />
        {regimes.map(r => (
          <StatCard key={r.label} label={`${r.label} — Ann. Return`}
            value={formatPercent(r.annualizedReturn)}
            subtitle={`Vol: ${formatPercent(r.annualizedVol)} | ${r.frequency?.toFixed(0)}% of time`} />
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginTop: 24 }}>
        <div className="card">
          <h3 style={{ marginBottom: 8 }}>30-Day Regime Forecast</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 12 }}>
            Probability of each regime over the next 30 days (from HMM transition matrix).
          </p>
          <ResponsiveContainer width="100%" height={250}>
            <AreaChart data={forecastData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="day" tick={{ fill: '#94a3b8' }} label={{ value: 'Days Ahead', fill: '#94a3b8', position: 'bottom' }} />
              <YAxis tick={{ fill: '#94a3b8' }} tickFormatter={v => v + '%'} />
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155' }} formatter={v => v + '%'} />
              {Object.keys(regimeColors).map(k => (
                <Area key={k} type="monotone" dataKey={k} stackId="1" fill={regimeColors[k]} stroke={regimeColors[k]} fillOpacity={0.6} />
              ))}
              <Legend />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 8 }}>Transition Matrix</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 12 }}>
            Probability of switching from one regime to another tomorrow.
          </p>
          {data.transitionMatrix && (
            <table style={{ width: '100%', textAlign: 'center' }}>
              <thead>
                <tr>
                  <th>From ↓ / To →</th>
                  {Object.keys(data.transitionMatrix).map(k => <th key={k} style={{ color: regimeColors[k] }}>{k}</th>)}
                </tr>
              </thead>
              <tbody>
                {Object.entries(data.transitionMatrix).map(([from, tos]) => (
                  <tr key={from}>
                    <td style={{ fontWeight: 600, color: regimeColors[from] }}>{from}</td>
                    {Object.values(tos).map((v, i) => (
                      <td key={i} style={{ fontWeight: v > 0.5 ? 700 : 400, color: v > 0.5 ? '#f1f5f9' : '#94a3b8' }}>
                        {(v * 100).toFixed(1)}%
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="card" style={{ marginTop: 24 }}>
        <h3 style={{ marginBottom: 8 }}>Recent Regime Timeline</h3>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={timelineData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis dataKey="index" tick={{ fill: '#94a3b8' }} />
            <YAxis tick={{ fill: '#94a3b8' }} tickFormatter={v => v + '%'} />
            <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155' }} formatter={v => v + '%'} />
            <Bar dataKey="return" name="Daily Return">
              {timelineData.map((d, i) => (
                <Cell key={i} fill={regimeColors[d.regime] || '#6366f1'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ====================== FACTOR ANALYSIS TAB ====================== */
function FactorResults({ data }) {
  if (!data) return <EmptyState icon={BarChart3} title="Run Factor Analysis (PCA)" description="Principal Component Analysis decomposes your portfolio's risk into uncorrelated factors. Shows what really drives your portfolio — if PC1 explains 80%, you're basically holding one bet." />;

  const components = data.components || [];
  const varianceData = components.map(c => ({
    name: `PC${c.component}`,
    explained: Math.round(c.explainedVariance * 1000) / 10,
    cumulative: Math.round(c.cumulativeVariance * 1000) / 10,
  }));

  return (
    <div>
      <div className="stats-grid">
        <StatCard label="Diversification Score" value={(data.diversificationScore * 100)?.toFixed(0) + '%'}
          subtitle={data.diversificationScore > 0.5 ? 'Well diversified' : 'Concentrated'} />
        <StatCard label="PC1 Dominance" value={(data.summary?.pc1Dominance * 100)?.toFixed(1) + '%'}
          subtitle="Variance explained by first factor" />
        <StatCard label="Components for 95%" value={data.nComponentsFor95Pct}
          subtitle="Factors needed to explain 95% of risk" />
        <StatCard label="Effective Dimension" value={data.summary?.effectiveDimension?.toFixed(1)}
          subtitle="True independent risk sources" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginTop: 24 }}>
        <div className="card">
          <h3 style={{ marginBottom: 8 }}>Explained Variance by Component</h3>
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={varianceData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
              <XAxis dataKey="name" tick={{ fill: '#94a3b8' }} />
              <YAxis tick={{ fill: '#94a3b8' }} tickFormatter={v => v + '%'} />
              <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155' }} formatter={v => v + '%'} />
              <Bar dataKey="explained" fill="#6366f1" name="Individual" radius={[4, 4, 0, 0]} />
              <Line type="monotone" dataKey="cumulative" stroke="#22d3ee" name="Cumulative" />
              <Legend />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 8 }}>Top Contributors per Factor</h3>
          {components.slice(0, 3).map(c => (
            <div key={c.component} style={{ marginBottom: 16 }}>
              <h4 style={{ fontSize: 13, color: 'var(--primary)', marginBottom: 4 }}>
                PC{c.component} ({(c.explainedVariance * 100).toFixed(1)}% of variance)
              </h4>
              {(c.topContributors || []).map(tc => (
                <div key={tc.symbol} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '2px 0' }}>
                  <span>{tc.symbol}</span>
                  <span style={{ color: tc.loading > 0 ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                    {tc.loading?.toFixed(3)}
                  </span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ====================== VOLATILITY TAB ====================== */
function VolatilityResults({ data }) {
  if (!data) return <EmptyState icon={Zap} title="Run Volatility Forecast" description="Forecasts future volatility using EWMA (Exponentially Weighted Moving Average). EWMA gives more weight to recent observations — capturing volatility clustering common in financial markets." />;

  const symbols = Object.keys(data).filter(k => !data[k].error);

  return (
    <div>
      <div className="stats-grid">
        {symbols.map(s => (
          <StatCard key={s} label={s}
            value={formatPercent(data[s].currentAnnualizedVol)}
            subtitle={`Forecast: ${formatPercent(data[s].forecastedVol)} | Long-run: ${formatPercent(data[s].longRunVol)}`} />
        ))}
      </div>

      {symbols.map(symbol => {
        const d = data[symbol];
        const historyData = (d.ewmaHistory || []).map((v, i) => ({ day: i, vol: Math.round(v * 10000) / 100 }));

        return (
          <div key={symbol} className="card" style={{ marginTop: 24 }}>
            <h3 style={{ marginBottom: 8 }}>{symbol} — EWMA Volatility History</h3>
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={historyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                <XAxis dataKey="day" tick={{ fill: '#94a3b8' }} />
                <YAxis tick={{ fill: '#94a3b8' }} tickFormatter={v => v + '%'} />
                <Tooltip contentStyle={{ background: '#1e293b', border: '1px solid #334155' }} formatter={v => v + '%'} />
                <Area type="monotone" dataKey="vol" fill="#6366f1" stroke="#818cf8" fillOpacity={0.3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        );
      })}
    </div>
  );
}
