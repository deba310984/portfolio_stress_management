import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444'];

export default function RiskDecomposition({ factorDecomposition }) {
  if (!factorDecomposition) return <p style={{ color: '#64748b' }}>No decomposition data</p>;

  const data = [
    { name: 'Market Risk', value: factorDecomposition.marketRisk || 0 },
    { name: 'Sector Risk', value: factorDecomposition.sectorRisk || 0 },
    { name: 'Idiosyncratic', value: factorDecomposition.idiosyncraticRisk || 0 },
    { name: 'Interest Rate', value: factorDecomposition.interestRateRisk || 0 },
    { name: 'Credit Risk', value: factorDecomposition.creditRisk || 0 },
  ].filter(d => d.value > 0);

  return (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={data}
          cx="50%"
          cy="50%"
          innerRadius={60}
          outerRadius={100}
          paddingAngle={3}
          dataKey="value"
          label={({ name, value }) => `${name}: ${value.toFixed(1)}%`}
          labelLine={{ stroke: '#94a3b8' }}
        >
          {data.map((_, i) => (
            <Cell key={i} fill={COLORS[i % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip
          contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 6, color: '#f1f5f9' }}
          formatter={(val) => [`${val.toFixed(1)}%`, 'Contribution']}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
