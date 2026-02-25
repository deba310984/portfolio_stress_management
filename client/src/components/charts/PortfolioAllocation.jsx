import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

const SECTOR_COLORS = {
  Technology: '#6366f1',
  Healthcare: '#10b981',
  'Financial Services': '#0ea5e9',
  'Consumer Cyclical': '#f59e0b',
  'Communication Services': '#8b5cf6',
  Energy: '#ef4444',
  Industrials: '#f97316',
  'Consumer Defensive': '#14b8a6',
  Utilities: '#64748b',
  'Real Estate': '#ec4899',
  'Basic Materials': '#a78bfa',
  Unknown: '#475569',
};

export default function PortfolioAllocation({ holdings = [] }) {
  // Group by sector
  const sectorMap = {};
  holdings.forEach(h => {
    const sector = h.sector || 'Unknown';
    sectorMap[sector] = (sectorMap[sector] || 0) + (h.marketValue || 0);
  });

  const data = Object.entries(sectorMap).map(([name, value]) => ({ name, value }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          outerRadius={100}
          dataKey="value"
          label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
          labelLine={{ stroke: '#94a3b8' }}
        >
          {data.map((entry, i) => (
            <Cell key={i} fill={SECTOR_COLORS[entry.name] || `hsl(${i * 40}, 60%, 50%)`} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 6, color: '#f1f5f9' }}
          formatter={(val) => [`$${Number(val).toLocaleString('en-US', { minimumFractionDigits: 2 })}`, 'Value']}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
