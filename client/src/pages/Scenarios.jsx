import { useState, useEffect } from 'react';
import { scenarioApi } from '../api';
import { Loading, Modal, EmptyState, Badge, severityColor, categoryLabel } from '../components/common/Shared';
import { Plus, Trash2, Zap, Download } from 'lucide-react';
import toast from 'react-hot-toast';

const CATEGORIES = ['historical', 'hypothetical', 'monte_carlo', 'factor_based', 'reverse', 'macro_economic'];
const SEVERITIES = ['mild', 'moderate', 'severe', 'extreme'];
const FACTORS = ['market', 'interest_rate', 'volatility', 'credit_spread', 'fx', 'commodity', 'sector_rotation', 'custom'];

export default function Scenarios() {
  const [scenarios, setScenarios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [tab, setTab] = useState('all');
  const [form, setForm] = useState({
    name: '', description: '', category: 'hypothetical', severity: 'moderate',
    shocks: [{ factor: 'market', shockType: 'relative', magnitude: -10, description: '' }],
    monteCarloParams: { numSimulations: 10000, timeHorizon: 252, confidenceLevel: 0.95, distributionType: 'normal', degreesOfFreedom: 5 },
    macroShocks: { gdpChange: 0, inflationChange: 0, interestRateChange: 0, unemploymentChange: 0, vixLevel: 20 },
    reverseStressParams: { targetLoss: -25, targetMetric: 'total_loss' },
    historicalEvent: { name: '', startDate: '', endDate: '' },
  });
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    try {
      const res = await scenarioApi.getAll(tab === 'all' ? undefined : tab);
      setScenarios(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [tab]);

  const seedPresets = async () => {
    try {
      const res = await scenarioApi.seedPresets();
      toast.success(res.data.message);
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const addShock = () => {
    setForm(f => ({
      ...f,
      shocks: [...f.shocks, { factor: 'market', shockType: 'relative', magnitude: 0, description: '' }],
    }));
  };

  const removeShock = (idx) => {
    setForm(f => ({ ...f, shocks: f.shocks.filter((_, i) => i !== idx) }));
  };

  const updateShock = (idx, field, value) => {
    setForm(f => {
      const updated = [...f.shocks];
      updated[idx] = { ...updated[idx], [field]: field === 'magnitude' ? Number(value) : value };
      return { ...f, shocks: updated };
    });
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) return toast.error('Scenario name required');
    setSubmitting(true);
    try {
      await scenarioApi.create(form);
      toast.success('Scenario created!');
      setShowModal(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete "${name}"?`)) return;
    try {
      await scenarioApi.delete(id);
      toast.success('Deleted');
      load();
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (loading) return <Loading />;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Stress Scenarios</h1>
          <p className="page-subtitle">Design and manage stress test scenarios</p>
        </div>
        <div className="btn-group">
          <button className="btn btn-secondary" onClick={seedPresets}>
            <Download /> Load Presets
          </button>
          <button className="btn btn-primary" onClick={() => setShowModal(true)}>
            <Plus /> New Scenario
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="tabs">
        <button className={`tab ${tab === 'all' ? 'active' : ''}`} onClick={() => setTab('all')}>All</button>
        {CATEGORIES.map(c => (
          <button key={c} className={`tab ${tab === c ? 'active' : ''}`} onClick={() => setTab(c)}>
            {categoryLabel(c)}
          </button>
        ))}
      </div>

      {scenarios.length === 0 ? (
        <EmptyState
          icon={Zap}
          title="No scenarios"
          description="Load preset scenarios or create a custom one"
          action={
            <div className="btn-group">
              <button className="btn btn-primary" onClick={seedPresets}>Load Presets</button>
              <button className="btn btn-secondary" onClick={() => setShowModal(true)}>Create Custom</button>
            </div>
          }
        />
      ) : (
        <div className="table-container card">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Category</th>
                <th>Severity</th>
                <th>Shocks</th>
                <th>Preset</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {scenarios.map(s => (
                <tr key={s._id}>
                  <td style={{ fontWeight: 600 }}>{s.name}</td>
                  <td><Badge type="info">{categoryLabel(s.category)}</Badge></td>
                  <td><Badge type={severityColor(s.severity)}>{s.severity}</Badge></td>
                  <td>{s.shocks?.length || (s.category === 'monte_carlo' ? 'MC' : s.category === 'macro_economic' ? 'Macro' : 0)}</td>
                  <td>{s.isPreset ? <Badge type="primary">Preset</Badge> : '-'}</td>
                  <td>
                    <button className="btn-icon" onClick={() => handleDelete(s._id, s.name)}>
                      <Trash2 style={{ width: 14, height: 14 }} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create Scenario Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Create Scenario"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Scenario'}
            </button>
          </>
        }
      >
        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Scenario Name</label>
            <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Market Crash -30%" />
          </div>
          <div className="form-group">
            <label className="form-label">Category</label>
            <select className="form-select" value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
              {CATEGORIES.map(c => <option key={c} value={c}>{categoryLabel(c)}</option>)}
            </select>
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label className="form-label">Severity</label>
            <select className="form-select" value={form.severity} onChange={e => setForm(f => ({ ...f, severity: e.target.value }))}>
              {SEVERITIES.map(s => <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>)}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <input className="form-input" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
          </div>
        </div>

        {/* Factor Shocks - for hypothetical / factor_based */}
        {['hypothetical', 'factor_based'].includes(form.category) && (
          <div style={{ marginTop: '1rem' }}>
            <h4 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Factor Shocks</h4>
            {form.shocks.map((s, i) => (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 100px auto', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'end' }}>
                <div>
                  {i === 0 && <label className="form-label">Factor</label>}
                  <select className="form-select" value={s.factor} onChange={e => updateShock(i, 'factor', e.target.value)}>
                    {FACTORS.map(f => <option key={f} value={f}>{f.replace(/_/g, ' ')}</option>)}
                  </select>
                </div>
                <div>
                  {i === 0 && <label className="form-label">Type</label>}
                  <select className="form-select" value={s.shockType} onChange={e => updateShock(i, 'shockType', e.target.value)}>
                    <option value="relative">Relative</option>
                    <option value="absolute">Absolute</option>
                  </select>
                </div>
                <div>
                  {i === 0 && <label className="form-label">Magnitude</label>}
                  <input className="form-input" type="number" value={s.magnitude} onChange={e => updateShock(i, 'magnitude', e.target.value)} />
                </div>
                <button className="btn-icon" onClick={() => removeShock(i)}>
                  <Trash2 style={{ width: 14, height: 14 }} />
                </button>
              </div>
            ))}
            <button className="btn btn-sm btn-secondary mt-1" onClick={addShock}><Plus /> Add Shock</button>
          </div>
        )}

        {/* Monte Carlo params */}
        {form.category === 'monte_carlo' && (
          <div style={{ marginTop: '1rem' }}>
            <h4 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Monte Carlo Parameters</h4>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Simulations</label>
                <input className="form-input" type="number" value={form.monteCarloParams.numSimulations} onChange={e => setForm(f => ({ ...f, monteCarloParams: { ...f.monteCarloParams, numSimulations: Number(e.target.value) } }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Time Horizon (days)</label>
                <input className="form-input" type="number" value={form.monteCarloParams.timeHorizon} onChange={e => setForm(f => ({ ...f, monteCarloParams: { ...f.monteCarloParams, timeHorizon: Number(e.target.value) } }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Confidence Level</label>
                <input className="form-input" type="number" step="0.01" value={form.monteCarloParams.confidenceLevel} onChange={e => setForm(f => ({ ...f, monteCarloParams: { ...f.monteCarloParams, confidenceLevel: Number(e.target.value) } }))} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Distribution</label>
                <select className="form-select" value={form.monteCarloParams.distributionType} onChange={e => setForm(f => ({ ...f, monteCarloParams: { ...f.monteCarloParams, distributionType: e.target.value } }))}>
                  <option value="normal">Normal</option>
                  <option value="t_distribution">Student-t (Fat Tails)</option>
                  <option value="historical_bootstrap">Historical Bootstrap</option>
                </select>
              </div>
              {form.monteCarloParams.distributionType === 't_distribution' && (
                <div className="form-group">
                  <label className="form-label">Degrees of Freedom</label>
                  <input className="form-input" type="number" value={form.monteCarloParams.degreesOfFreedom} onChange={e => setForm(f => ({ ...f, monteCarloParams: { ...f.monteCarloParams, degreesOfFreedom: Number(e.target.value) } }))} />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Macro Shocks */}
        {form.category === 'macro_economic' && (
          <div style={{ marginTop: '1rem' }}>
            <h4 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Macro Economic Shocks</h4>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">GDP Change (%)</label>
                <input className="form-input" type="number" step="0.1" value={form.macroShocks.gdpChange} onChange={e => setForm(f => ({ ...f, macroShocks: { ...f.macroShocks, gdpChange: Number(e.target.value) } }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Inflation Change (%)</label>
                <input className="form-input" type="number" step="0.1" value={form.macroShocks.inflationChange} onChange={e => setForm(f => ({ ...f, macroShocks: { ...f.macroShocks, inflationChange: Number(e.target.value) } }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Interest Rate Change (%)</label>
                <input className="form-input" type="number" step="0.1" value={form.macroShocks.interestRateChange} onChange={e => setForm(f => ({ ...f, macroShocks: { ...f.macroShocks, interestRateChange: Number(e.target.value) } }))} />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Unemployment Change (%)</label>
                <input className="form-input" type="number" step="0.1" value={form.macroShocks.unemploymentChange} onChange={e => setForm(f => ({ ...f, macroShocks: { ...f.macroShocks, unemploymentChange: Number(e.target.value) } }))} />
              </div>
              <div className="form-group">
                <label className="form-label">VIX Level</label>
                <input className="form-input" type="number" value={form.macroShocks.vixLevel} onChange={e => setForm(f => ({ ...f, macroShocks: { ...f.macroShocks, vixLevel: Number(e.target.value) } }))} />
              </div>
            </div>
          </div>
        )}

        {/* Historical Event */}
        {form.category === 'historical' && (
          <div style={{ marginTop: '1rem' }}>
            <h4 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Historical Event</h4>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Event Name</label>
                <input className="form-input" value={form.historicalEvent.name} onChange={e => setForm(f => ({ ...f, historicalEvent: { ...f.historicalEvent, name: e.target.value } }))} placeholder="e.g. COVID-19 Crash" />
              </div>
              <div className="form-group">
                <label className="form-label">Start Date</label>
                <input className="form-input" type="date" value={form.historicalEvent.startDate} onChange={e => setForm(f => ({ ...f, historicalEvent: { ...f.historicalEvent, startDate: e.target.value } }))} />
              </div>
              <div className="form-group">
                <label className="form-label">End Date</label>
                <input className="form-input" type="date" value={form.historicalEvent.endDate} onChange={e => setForm(f => ({ ...f, historicalEvent: { ...f.historicalEvent, endDate: e.target.value } }))} />
              </div>
            </div>
          </div>
        )}

        {/* Reverse Stress */}
        {form.category === 'reverse' && (
          <div style={{ marginTop: '1rem' }}>
            <h4 style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.5rem' }}>Reverse Stress Parameters</h4>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">Target Loss (%)</label>
                <input className="form-input" type="number" value={form.reverseStressParams.targetLoss} onChange={e => setForm(f => ({ ...f, reverseStressParams: { ...f.reverseStressParams, targetLoss: Number(e.target.value) } }))} />
              </div>
              <div className="form-group">
                <label className="form-label">Target Metric</label>
                <select className="form-select" value={form.reverseStressParams.targetMetric} onChange={e => setForm(f => ({ ...f, reverseStressParams: { ...f.reverseStressParams, targetMetric: e.target.value } }))}>
                  <option value="total_loss">Total Loss</option>
                  <option value="var_breach">VaR Breach</option>
                  <option value="drawdown">Drawdown</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
