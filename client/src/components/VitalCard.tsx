import { LucideIcon, TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { HealthStatus } from '../types';

interface VitalCardProps {
  label: string;
  value: string;
  unit?: string;
  status: HealthStatus;
  Icon: LucideIcon;
  prevValue?: number;
  currentRaw?: number;
  description?: string;
}

const STATUS_STYLES: Record<HealthStatus, { border: string; glow: string; badge: string; dot: string }> = {
  normal:   { border: 'border-emerald-500/40', glow: '',                    badge: 'bg-emerald-500/20 text-emerald-400', dot: 'bg-emerald-400' },
  warning:  { border: 'border-amber-500/60',   glow: 'shadow-amber-500/20', badge: 'bg-amber-500/20 text-amber-400',    dot: 'bg-amber-400 animate-pulse' },
  critical: { border: 'border-red-500/70',     glow: 'shadow-red-500/30',   badge: 'bg-red-500/20 text-red-400',        dot: 'bg-red-400 animate-pulse' },
};

const STATUS_LABEL: Record<HealthStatus, string> = {
  normal: 'Normal', warning: 'Warning', critical: 'Critical',
};

export default function VitalCard({ label, value, unit, status, Icon, prevValue, currentRaw, description }: VitalCardProps) {
  const s = STATUS_STYLES[status];

  let Trend = Minus;
  let trendColor = 'text-slate-500';
  if (prevValue !== undefined && currentRaw !== undefined) {
    const diff = currentRaw - prevValue;
    if (diff > 0.5) { Trend = TrendingUp;   trendColor = 'text-red-400'; }
    if (diff < -0.5) { Trend = TrendingDown; trendColor = 'text-sky-400'; }
  }

  return (
    <div className={`bg-slate-800 rounded-xl p-4 border ${s.border} shadow-lg ${s.glow} transition-all duration-500`}>
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-2">
          <div className={`p-1.5 rounded-lg ${s.badge}`}>
            <Icon className="w-4 h-4" />
          </div>
          <span className="text-slate-400 text-sm font-medium">{label}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className={`w-2 h-2 rounded-full ${s.dot}`} />
          <span className={`text-xs font-semibold ${s.badge.split(' ')[1]}`}>{STATUS_LABEL[status]}</span>
        </div>
      </div>

      <div className="flex items-end justify-between">
        <div>
          <span className="text-2xl font-bold text-white">{value}</span>
          {unit && <span className="text-slate-400 text-sm ml-1">{unit}</span>}
          {description && <p className="text-xs text-slate-500 mt-0.5">{description}</p>}
        </div>
        <Trend className={`w-5 h-5 ${trendColor}`} />
      </div>
    </div>
  );
}
