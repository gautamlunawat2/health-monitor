import { RadialBarChart, RadialBar, ResponsiveContainer } from 'recharts';
import { Brain, TrendingUp, TrendingDown, Minus, Activity, Zap, AlertCircle } from 'lucide-react';
import { MLAnalysis, Vitals } from '../types';

interface MLPanelProps {
  ml: MLAnalysis;
  currentVitals: Vitals;
}

// ── Risk gauge helpers ────────────────────────────────────────────────────

function riskColor(score: number) {
  if (score >= 75) return { text: 'text-red-400',    ring: '#ef4444', bg: 'bg-red-500/10 border-red-500/30',    label: 'High Risk'     };
  if (score >= 45) return { text: 'text-amber-400',  ring: '#f59e0b', bg: 'bg-amber-500/10 border-amber-500/30', label: 'Moderate Risk' };
  if (score >= 20) return { text: 'text-yellow-400', ring: '#eab308', bg: 'bg-yellow-500/10 border-yellow-500/30', label: 'Low Risk'   };
  return                  { text: 'text-emerald-400', ring: '#22c55e', bg: 'bg-emerald-500/10 border-emerald-500/30', label: 'Healthy'  };
}

// ── Forecast trend icon ───────────────────────────────────────────────────

const VITAL_LABELS: Record<string, string> = {
  heart_rate: 'HR', spo2: 'SpO2', temperature: 'Temp',
  systolic_bp: 'BP', respiratory_rate: 'RR',
};

const VITAL_UNITS: Record<string, string> = {
  heart_rate: 'bpm', spo2: '%', temperature: '°C',
  systolic_bp: 'mmHg', respiratory_rate: '/m',
};

function ForecastRow({ vitalKey, current, predicted }: { vitalKey: string; current: number; predicted: number }) {
  const diff = predicted - current;
  const absDiff = Math.abs(diff);
  const significant = absDiff > 0.5;

  const Icon  = !significant ? Minus : diff > 0 ? TrendingUp : TrendingDown;
  const color = !significant ? 'text-slate-500'
              : diff > 0     ? 'text-orange-400'
              :                'text-sky-400';

  const fmt = (v: number) =>
    vitalKey === 'temperature' ? v.toFixed(1)
    : vitalKey === 'spo2'      ? Math.round(v).toString()
    : Math.round(v).toString();

  return (
    <div className="flex items-center justify-between py-1 border-b border-slate-700/50 last:border-0">
      <span className="text-xs text-slate-400 w-10">{VITAL_LABELS[vitalKey]}</span>
      <span className="text-xs font-mono text-slate-300">{fmt(current)}</span>
      <Icon className={`w-3.5 h-3.5 ${color}`} />
      <span className={`text-xs font-mono font-semibold ${color}`}>
        {fmt(predicted)} <span className="text-slate-500 font-normal">{VITAL_UNITS[vitalKey]}</span>
      </span>
    </div>
  );
}

// ── Pattern badge ─────────────────────────────────────────────────────────

const CRITICAL_PATTERNS = ['Severe Hypoxia', 'High Fever', 'Hypertensive Crisis', 'Hypothermia Risk'];

function PatternBadge({ label }: { label: string }) {
  const isCrit = CRITICAL_PATTERNS.includes(label);
  return (
    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
      isCrit ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/15 text-amber-400'
    }`}>
      {label}
    </span>
  );
}

// ── Main component ────────────────────────────────────────────────────────

export default function MLPanel({ ml, currentVitals }: MLPanelProps) {
  const rc = riskColor(ml.riskScore);

  const gaugeData = [
    { name: 'risk', value: ml.riskScore, fill: rc.ring },
    { name: 'bg',   value: 100 - ml.riskScore, fill: '#1e293b' },
  ];

  const forecastKeys = ['heart_rate', 'spo2', 'temperature', 'systolic_bp', 'respiratory_rate'];

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-slate-700 bg-slate-800/80">
        <Brain className="w-4 h-4 text-violet-400" />
        <span className="font-semibold text-white text-sm">AI Health Analytics</span>
        <span className="ml-auto text-xs text-slate-500 font-mono">{ml.modelInfo}</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-0 divide-y md:divide-y-0 md:divide-x divide-slate-700">

        {/* ── Risk Score Gauge ── */}
        <div className="p-4 flex flex-col items-center justify-center gap-1">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-1">Neural Network Risk</p>
          <div className="relative w-28 h-16">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                cx="50%" cy="100%"
                innerRadius="80%" outerRadius="110%"
                startAngle={180} endAngle={0}
                data={gaugeData}
              >
                <RadialBar dataKey="value" cornerRadius={4} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="absolute inset-0 flex items-end justify-center pb-0">
              <span className={`text-2xl font-bold ${rc.text}`}>{ml.riskScore}</span>
            </div>
          </div>
          <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${rc.bg} ${rc.text}`}>
            {rc.label}
          </span>
        </div>

        {/* ── EWMA Anomaly Detection ── */}
        <div className="p-4">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-2">EWMA Anomaly Detection</p>
          <div className={`flex items-center gap-2 mb-3 px-2.5 py-1.5 rounded-lg ${
            ml.anomalyDetected ? 'bg-red-500/10 border border-red-500/30' : 'bg-emerald-500/10 border border-emerald-500/30'
          }`}>
            <div className={`w-2 h-2 rounded-full ${ml.anomalyDetected ? 'bg-red-400 animate-pulse' : 'bg-emerald-400'}`} />
            <span className={`text-xs font-semibold ${ml.anomalyDetected ? 'text-red-400' : 'text-emerald-400'}`}>
              {ml.anomalyDetected ? 'Anomaly Detected' : 'No Anomaly'}
            </span>
          </div>
          {Object.keys(ml.zScores).length > 0 ? (
            <div className="space-y-1">
              {Object.entries(ml.zScores)
                .sort(([, a], [, b]) => b - a)
                .slice(0, 4)
                .map(([key, z]) => (
                  <div key={key} className="flex items-center gap-2">
                    <span className="text-xs text-slate-400 w-16 truncate">{VITAL_LABELS[key] ?? key}</span>
                    <div className="flex-1 bg-slate-700 rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-all ${z > 3 ? 'bg-red-400' : z > 2 ? 'bg-amber-400' : 'bg-sky-400'}`}
                        style={{ width: `${Math.min(100, (z / 4) * 100)}%` }}
                      />
                    </div>
                    <span className={`text-xs font-mono w-8 text-right ${z > 3 ? 'text-red-400' : z > 2 ? 'text-amber-400' : 'text-slate-400'}`}>
                      {z.toFixed(1)}σ
                    </span>
                  </div>
                ))}
              <p className="text-xs text-slate-600 mt-1">z-scores vs patient baseline</p>
            </div>
          ) : (
            <p className="text-xs text-slate-500">Warming up baseline... ({VITAL_LABELS['heart_rate']} ≥15 readings needed)</p>
          )}
        </div>

        {/* ── 30s Forecast ── */}
        <div className="p-4">
          <div className="flex items-center gap-1.5 mb-2">
            <Activity className="w-3.5 h-3.5 text-sky-400" />
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">30s Forecast (LinReg)</p>
          </div>
          {ml.forecast ? (
            <div>
              {forecastKeys.map(k => (
                <ForecastRow
                  key={k}
                  vitalKey={k}
                  current={(currentVitals as unknown as Record<string, number>)[k]}
                  predicted={ml.forecast![k]}
                />
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">Collecting data for forecast...</p>
          )}
        </div>

        {/* ── Clinical Patterns ── */}
        <div className="p-4">
          <div className="flex items-center gap-1.5 mb-2">
            <Zap className="w-3.5 h-3.5 text-amber-400" />
            <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">Detected Patterns</p>
          </div>
          {ml.patterns.length === 0 ? (
            <div className="flex items-center gap-2 text-emerald-400">
              <div className="w-2 h-2 rounded-full bg-emerald-400" />
              <span className="text-xs font-medium">All vitals within normal clinical ranges</span>
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {ml.patterns.map(p => <PatternBadge key={p} label={p} />)}
            </div>
          )}
          {ml.anomalyDetected && ml.anomalousVitals.length > 0 && (
            <div className="mt-3 flex items-start gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
              <p className="text-xs text-red-300">
                EWMA flagged: {ml.anomalousVitals.map(v => VITAL_LABELS[v] ?? v).join(', ')}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
