import { useState } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis,
  CartesianGrid, Tooltip,
} from 'recharts';
import { Vitals } from '../types';

interface VitalsChartProps {
  history: Vitals[];
}

const METRICS = [
  { key: 'heart_rate',       label: 'Heart Rate (bpm)',      color: '#ef4444', domain: [30, 180]  as [number, number] },
  { key: 'spo2',             label: 'SpO2 (%)',              color: '#3b82f6', domain: [80, 102]  as [number, number] },
  { key: 'temperature',      label: 'Temperature (°C)',      color: '#f59e0b', domain: [33, 42]   as [number, number] },
  { key: 'systolic_bp',      label: 'Systolic BP (mmHg)',    color: '#8b5cf6', domain: [60, 210]  as [number, number] },
  { key: 'respiratory_rate', label: 'Respiratory Rate (/m)', color: '#10b981', domain: [5, 40]    as [number, number] },
];

function formatTime(ts?: string) {
  if (!ts) return '';
  const d = new Date(ts);
  return `${d.getHours().toString().padStart(2,'0')}:${d.getMinutes().toString().padStart(2,'0')}:${d.getSeconds().toString().padStart(2,'0')}`;
}

export default function VitalsChart({ history }: VitalsChartProps) {
  const [selected, setSelected] = useState('heart_rate');
  const metric = METRICS.find(m => m.key === selected)!;

  const data = history.map(v => ({
    time: formatTime(v.recorded_at),
    value: +(v as unknown as Record<string, number>)[metric.key]?.toFixed(1),
  }));

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 p-4">
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <span className="text-sm font-semibold text-slate-300 mr-2">Trend:</span>
        {METRICS.map(m => (
          <button
            key={m.key}
            onClick={() => setSelected(m.key)}
            style={selected === m.key ? { borderColor: m.color, color: m.color, backgroundColor: m.color + '22' } : {}}
            className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
              selected === m.key ? '' : 'border-slate-600 text-slate-400 hover:border-slate-400'
            }`}
          >
            {m.label.split(' (')[0]}
          </button>
        ))}
      </div>

      {data.length === 0 ? (
        <div className="h-48 flex items-center justify-center text-slate-500">Waiting for data...</div>
      ) : (
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={data} margin={{ top: 5, right: 10, left: -10, bottom: 0 }}>
            <defs>
              <linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor={metric.color} stopOpacity={0.3} />
                <stop offset="95%" stopColor={metric.color} stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
            <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#64748b' }} interval="preserveStartEnd" />
            <YAxis domain={metric.domain} tick={{ fontSize: 10, fill: '#64748b' }} />
            <Tooltip
              contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: 8, fontSize: 12 }}
              labelStyle={{ color: '#94a3b8' }}
              itemStyle={{ color: metric.color }}
            />
            <Area
              type="monotone"
              dataKey="value"
              name={metric.label}
              stroke={metric.color}
              strokeWidth={2}
              fill="url(#chartGrad)"
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
