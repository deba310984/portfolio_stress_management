import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { portfolioApi } from '../api';
import { Loading, Modal, EmptyState, formatCurrency, Badge } from '../components/common/Shared';
import { Plus, Trash2, RefreshCw, Briefcase } from 'lucide-react';
import toast from 'react-hot-toast';

const INITIAL_HOLDING = { symbol: '', name: '', quantity: 0, averageCost: 0, assetClass: 'equity' };

export default function Portfolios() {
  const [portfolios, setPortfolios] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({ name: '', description: '', cash: 0, holdings: [{ ...INITIAL_HOLDING }] });
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  const load = async () => {
    try {
      const res = await portfolioApi.getAll();
      setPortfolios(res.data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const addHolding = () => {
    setForm(f => ({ ...f, holdings: [...f.holdings, { ...INITIAL_HOLDING }] }));
  };

  const removeHolding = (idx) => {
    setForm(f => ({ ...f, holdings: f.holdings.filter((_, i) => i !== idx) }));
  };

  const updateHolding = (idx, field, value) => {
    setForm(f => {
      const updated = [...f.holdings];
      updated[idx] = { ...updated[idx], [field]: value };
      return { ...f, holdings: updated };
    });
  };

  const handleSubmit = async () => {
    if (!form.name.trim()) return toast.error('Portfolio name is required');
    if (!form.holdings.some(h => h.symbol.trim())) return toast.error('Add at least one holding');

    setSubmitting(true);
    try {
      const payload = {
        ...form,
        cash: Number(form.cash) || 0,
        holdings: form.holdings
          .filter(h => h.symbol.trim())
          .map(h => ({
            ...h,
            symbol: h.symbol.toUpperCase().trim(),
            quantity: Number(h.quantity) || 0,
            averageCost: Number(h.averageCost) || 0,
          })),
      };
      const res = await portfolioApi.create(payload);
      toast.success('Portfolio created!');
      setShowModal(false);
      setForm({ name: '', description: '', cash: 0, holdings: [{ ...INITIAL_HOLDING }] });
      navigate(`/portfolios/${res.data._id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`Delete portfolio "${name}"?`)) return;
    try {
      await portfolioApi.delete(id);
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
          <h1 className="page-title">Portfolios</h1>
          <p className="page-subtitle">Manage your investment portfolios</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowModal(true)}>
          <Plus /> New Portfolio
        </button>
      </div>

      {portfolios.length === 0 ? (
        <EmptyState
          icon={Briefcase}
          title="No portfolios yet"
          description="Create your first portfolio to start stress testing"
          action={<button className="btn btn-primary" onClick={() => setShowModal(true)}><Plus /> Create Portfolio</button>}
        />
      ) : (
        <div className="table-container card">
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Holdings</th>
                <th>Total Value</th>
                <th>Beta</th>
                <th>Volatility</th>
                <th>VaR (95%)</th>
                <th>Sharpe</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {portfolios.map(p => (
                <tr key={p._id}>
                  <td><Link to={`/portfolios/${p._id}`} style={{ fontWeight: 600 }}>{p.name}</Link></td>
                  <td>{p.holdings?.length || 0}</td>
                  <td style={{ fontWeight: 600 }}>{formatCurrency(p.totalValue)}</td>
                  <td>{(p.riskMetrics?.portfolioBeta || 0).toFixed(2)}</td>
                  <td>{((p.riskMetrics?.portfolioVolatility || 0) * 100).toFixed(1)}%</td>
                  <td style={{ color: 'var(--danger)' }}>{formatCurrency(p.riskMetrics?.valueAtRisk95)}</td>
                  <td>{(p.riskMetrics?.sharpeRatio || 0).toFixed(2)}</td>
                  <td>
                    <div className="btn-group">
                      <button className="btn-icon" title="Delete" onClick={() => handleDelete(p._id, p.name)}>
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

      {/* Create Portfolio Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Create Portfolio"
        footer={
          <>
            <button className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
            <button className="btn btn-primary" onClick={handleSubmit} disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Portfolio'}
            </button>
          </>
        }
      >
        <div className="form-group">
          <label className="form-label">Portfolio Name</label>
          <input className="form-input" value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Growth Portfolio" />
        </div>
        <div className="form-group">
          <label className="form-label">Description</label>
          <textarea className="form-textarea" value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} placeholder="Optional description" />
        </div>
        <div className="form-group">
          <label className="form-label">Cash Position ($)</label>
          <input className="form-input" type="number" value={form.cash} onChange={e => setForm(f => ({ ...f, cash: e.target.value }))} />
        </div>

        <h4 style={{ margin: '1rem 0 0.5rem', fontSize: '0.875rem', color: 'var(--text-secondary)' }}>Holdings</h4>
        {form.holdings.map((h, i) => (
          <div key={i} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr 80px auto', gap: '0.5rem', marginBottom: '0.5rem', alignItems: 'end' }}>
            <div>
              {i === 0 && <label className="form-label">Symbol</label>}
              <input className="form-input" value={h.symbol} onChange={e => updateHolding(i, 'symbol', e.target.value)} placeholder="AAPL" />
            </div>
            <div>
              {i === 0 && <label className="form-label">Name</label>}
              <input className="form-input" value={h.name} onChange={e => updateHolding(i, 'name', e.target.value)} placeholder="Apple Inc" />
            </div>
            <div>
              {i === 0 && <label className="form-label">Qty</label>}
              <input className="form-input" type="number" value={h.quantity} onChange={e => updateHolding(i, 'quantity', e.target.value)} />
            </div>
            <div>
              {i === 0 && <label className="form-label">Avg Cost</label>}
              <input className="form-input" type="number" value={h.averageCost} onChange={e => updateHolding(i, 'averageCost', e.target.value)} />
            </div>
            <div>
              {i === 0 && <label className="form-label">Class</label>}
              <select className="form-select" value={h.assetClass} onChange={e => updateHolding(i, 'assetClass', e.target.value)}>
                <option value="equity">Equity</option>
                <option value="fixed_income">Fixed Income</option>
                <option value="commodity">Commodity</option>
                <option value="crypto">Crypto</option>
                <option value="cash">Cash</option>
                <option value="alternative">Alternative</option>
              </select>
            </div>
            <button className="btn-icon" onClick={() => removeHolding(i)} style={{ marginBottom: '2px' }}>
              <Trash2 style={{ width: 14, height: 14 }} />
            </button>
          </div>
        ))}
        <button className="btn btn-sm btn-secondary mt-1" onClick={addHolding}>
          <Plus /> Add Holding
        </button>
      </Modal>
    </div>
  );
}
