import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';

const COLORS = ['#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function SensitivityChart({ sensitivityData = [] }) {
  if (!sensitivityData.length) return <p style={{ color: '#64748b' }}>No sensitivity data</p>;

  // Transform to Recharts format
  const factor = sensitivityData[0];
  const data = factor.shockLevels.map((level, i) => {
    const point = { shock: `${level}%` };
    sensitivityData.forEach((s, fi) => {
      point[s.factor] = s.pnlAtEachLevel[i];
    });
    return point;
  });

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={data} margin={{ top: 10, right: 20, left: 20, bottom: 10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
        <XAxis dataKey="shock" tick={{ fill: '#94a3b8', fontSize: 11 }} />
        <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} tickFormatter={v => `$${(v / 1000).toFixed(0)}K`} />
        <Tooltip
          contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 6, color: '#f1f5f9' }}
          formatter={(val) => [`$${Number(val).toLocaleString('en-US', { minimumFractionDigits: 2 })}`, 'P&L']}
        />
        <Legend />
        {sensitivityData.map((s, i) => (
          <Line
            key={s.factor}
            type="monotone"
            dataKey={s.factor}
            stroke={COLORS[i % COLORS.length]}
            strokeWidth={2}
            dot={{ r: 3 }}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
