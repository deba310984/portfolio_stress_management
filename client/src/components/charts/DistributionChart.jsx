import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine,
} from 'recharts';

export default function DistributionChart({ distributionBuckets = [], percentiles = {} }) {
  if (!distributionBuckets.length) return <p style={{ color: '#64748b' }}>No distribution data</p>;

  const data = distributionBuckets.map(b => ({
    range: `${(b.rangeStart * 100).toFixed(1)}%`,
    rangeVal: (b.rangeStart + b.rangeEnd) / 2,
    count: b.count,
    frequency: b.frequency,
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data} margin={{ top: 10, right: 20, left: 20, bottom: 10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
        <XAxis
          dataKey="range"
          tick={{ fill: '#94a3b8', fontSize: 9 }}
          interval={Math.floor(data.length / 10)}
        />
        <YAxis tick={{ fill: '#94a3b8', fontSize: 11 }} />
        <Tooltip
          contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 6, color: '#f1f5f9' }}
          formatter={(val, name) => [name === 'count' ? val : `${(val * 100).toFixed(2)}%`, name]}
        />
        {percentiles?.p5 !== undefined && (
          <ReferenceLine x={`${(percentiles.p5 * 100).toFixed(1)}%`} stroke="#ef4444" strokeDasharray="3 3" label={{ value: '5th', fill: '#ef4444', fontSize: 10 }} />
        )}
        <Bar dataKey="count" fill="#6366f1" radius={[2, 2, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
