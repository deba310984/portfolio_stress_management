export function Loading({ text = 'Loading...' }) {
  return (
    <div className="loading-container">
      <div className="spinner" />
      <span className="loading-text">{text}</span>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="empty-state">
      {Icon && <Icon />}
      <h3 style={{ marginBottom: '0.5rem' }}>{title}</h3>
      {description && <p style={{ fontSize: '0.875rem', marginBottom: '1rem' }}>{description}</p>}
      {action}
    </div>
  );
}

export function Modal({ isOpen, onClose, title, children, footer }) {
  if (!isOpen) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">{title}</h3>
          <button className="btn-icon" onClick={onClose}>✕</button>
        </div>
        {children}
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

export function StatCard({ label, value, change, positive }) {
  const valueClass = positive === true ? 'positive' : positive === false ? 'negative' : '';
  return (
    <div className="stat-card">
      <div className="stat-label">{label}</div>
      <div className={`stat-value ${valueClass}`}>{value}</div>
      {change !== undefined && (
        <div className={`stat-change ${positive ? 'positive' : 'negative'}`}>{change}</div>
      )}
    </div>
  );
}

export function Badge({ type = 'primary', children }) {
  return <span className={`badge badge-${type}`}>{children}</span>;
}

export function formatCurrency(num) {
  if (num === undefined || num === null || isNaN(num)) return '$0.00';
  const prefix = num < 0 ? '-$' : '$';
  return prefix + Math.abs(num).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function formatPercent(num, decimals = 2) {
  if (num === undefined || num === null || isNaN(num)) return '0.00%';
  return `${num >= 0 ? '+' : ''}${num.toFixed(decimals)}%`;
}

export function formatNumber(num, decimals = 2) {
  if (num === undefined || num === null || isNaN(num)) return '0';
  return Number(num).toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
}

export function severityColor(severity) {
  const map = { mild: 'success', moderate: 'warning', severe: 'danger', extreme: 'danger' };
  return map[severity] || 'primary';
}

export function categoryLabel(category) {
  const map = {
    historical: 'Historical',
    hypothetical: 'Hypothetical',
    monte_carlo: 'Monte Carlo',
    factor_based: 'Factor-Based',
    reverse: 'Reverse',
    macro_economic: 'Macro Economic',
  };
  return map[category] || category;
}
