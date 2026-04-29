import { AlertTriangle, CheckCheck, ShieldAlert, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Alert } from '../types';

interface AlertPanelProps {
  patientId: number;
  alerts: Alert[];
}

const VITAL_LABELS: Record<string, string> = {
  heart_rate: 'Heart Rate', spo2: 'SpO2', temperature: 'Temperature',
  systolic_bp: 'Blood Pressure', respiratory_rate: 'Respiratory Rate',
};

function timeAgo(ts: string) {
  const diff = (Date.now() - new Date(ts).getTime()) / 1000;
  if (diff < 60)   return `${Math.floor(diff)}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

export default function AlertPanel({ patientId, alerts }: AlertPanelProps) {
  const { markAllRead } = useApp();
  const unread = alerts.filter(a => !a.is_read).length;

  async function handleMarkAll() {
    await fetch(`/api/alerts/read-all/${patientId}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${localStorage.getItem('vw_token')}` },
    });
    markAllRead(patientId);
  }

  return (
    <div className="bg-slate-800 rounded-xl border border-slate-700 flex flex-col h-full">
      <div className="flex items-center justify-between p-4 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-amber-400" />
          <span className="font-semibold text-white text-sm">Alerts</span>
          {unread > 0 && (
            <span className="bg-red-500 text-white text-xs px-1.5 py-0.5 rounded-full font-bold">{unread}</span>
          )}
        </div>
        {unread > 0 && (
          <button
            onClick={handleMarkAll}
            className="flex items-center gap-1 text-xs text-slate-400 hover:text-sky-400 transition-colors"
          >
            <CheckCheck className="w-3.5 h-3.5" /> Mark all read
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin divide-y divide-slate-700/50">
        {alerts.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full py-12 text-slate-500">
            <CheckCheck className="w-8 h-8 mb-2 text-emerald-500/50" />
            <p className="text-sm">No alerts — all vitals normal</p>
          </div>
        ) : (
          alerts.map(alert => (
            <AlertRow key={alert.id} alert={alert} />
          ))
        )}
      </div>
    </div>
  );
}

function AlertRow({ alert }: { alert: Alert }) {
  const isCrit = alert.severity === 'critical';
  return (
    <div className={`px-4 py-3 flex gap-3 ${alert.is_read ? 'opacity-50' : ''} ${isCrit ? 'bg-red-500/5' : 'bg-amber-500/5'}`}>
      <div className="mt-0.5 shrink-0">
        {isCrit
          ? <X className="w-4 h-4 text-red-400" />
          : <AlertTriangle className="w-4 h-4 text-amber-400" />
        }
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <span className={`text-xs font-bold uppercase tracking-wide ${isCrit ? 'text-red-400' : 'text-amber-400'}`}>
            {alert.severity} — {VITAL_LABELS[alert.vital_type] || alert.vital_type}
          </span>
          <span className="text-xs text-slate-500 shrink-0">{timeAgo(alert.created_at)}</span>
        </div>
        <p className="text-xs text-slate-300 mt-0.5 leading-snug">{alert.message}</p>
      </div>
    </div>
  );
}
