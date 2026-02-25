import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

const PATH_COLORS = [
  '#6366f1', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444',
  '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#06b6d4',
];

export default function MonteCarloFan({ samplePaths = [], originalValue = 0 }) {
  if (!samplePaths.length) return <p style={{ color: '#64748b' }}>No simulation data</p>;

  // Use a subset of paths for visualization
  const paths = samplePaths.slice(0, 50);
  const numSteps = paths[0]?.length || 0;

  // Calculate percentile bands at each time step
  const bandData = [];
  for (let t = 0; t < numSteps; t += Math.max(1, Math.floor(numSteps / 200))) {
    const values = paths.map(p => p[t]).sort((a, b) => a - b);
    const n = values.length;
    bandData.push({
      step: t,
      p5: values[Math.floor(n * 0.05)] || 0,
      p25: values[Math.floor(n * 0.25)] || 0,
      p50: values[Math.floor(n * 0.50)] || 0,
      p75: values[Math.floor(n * 0.75)] || 0,
      p95: values[Math.floor(n * 0.95)] || 0,
    });
  }

  return (
    <ResponsiveContainer width="100%" height={350}>
      <AreaChart data={bandData} margin={{ top: 10, right: 20, left: 20, bottom: 10 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
        <XAxis
          dataKey="step"
          tick={{ fill: '#94a3b8', fontSize: 11 }}
          label={{ value: 'Trading Days', position: 'insideBottom', offset: -5, fill: '#94a3b8' }}
        />
        <YAxis
          tick={{ fill: '#94a3b8', fontSize: 11 }}
          tickFormatter={v => `$${(v / 1000).toFixed(0)}K`}
        />
        <Tooltip
          contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: 6, color: '#f1f5f9' }}
          formatter={(val) => [`$${Number(val).toLocaleString('en-US', { minimumFractionDigits: 0 })}`, '']}
          labelFormatter={(v) => `Day ${v}`}
        />
        <Area type="monotone" dataKey="p95" stroke="none" fill="#6366f1" fillOpacity={0.1} />
        <Area type="monotone" dataKey="p75" stroke="none" fill="#6366f1" fillOpacity={0.15} />
        <Area type="monotone" dataKey="p50" stroke="#6366f1" strokeWidth={2} fill="#6366f1" fillOpacity={0.2} />
        <Area type="monotone" dataKey="p25" stroke="none" fill="#0f172a" fillOpacity={0.6} />
        <Area type="monotone" dataKey="p5" stroke="none" fill="#0f172a" fillOpacity={0.8} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
