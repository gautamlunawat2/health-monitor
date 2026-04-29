import { useEffect, useState } from 'react';
import { Heart, PhoneCall } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { Patient, Vitals } from '../types';
import Navbar from '../components/Navbar';
import VitalsGrid, { getOverallStatus } from '../components/VitalsGrid';
import VitalsChart from '../components/VitalsChart';
import AlertPanel from '../components/AlertPanel';
import ChatPanel from '../components/ChatPanel';
import MLPanel from '../components/MLPanel';
import AIChat from '../components/AIChat';

const DEFAULT_VITALS: Vitals = {
  heart_rate: 72, spo2: 98, temperature: 36.8,
  systolic_bp: 120, diastolic_bp: 80, respiratory_rate: 16,
};

const STATUS_BANNER: Record<string, { bg: string; text: string; label: string }> = {
  normal:   { bg: 'bg-emerald-500/10 border-emerald-500/30', text: 'text-emerald-400', label: 'Your loved one is doing well' },
  warning:  { bg: 'bg-amber-500/10 border-amber-500/30',     text: 'text-amber-400',   label: 'Attention needed — some vitals are out of range' },
  critical: { bg: 'bg-red-500/15 border-red-500/40',         text: 'text-red-400',     label: 'EMERGENCY — Please contact the doctor immediately!' },
};

export default function FamilyDashboard() {
  const { token, liveVitals, mlData, alerts } = useApp();
  const [patients, setPatients]     = useState<Patient[]>([]);
  const [selected, setSelected]     = useState<Patient | null>(null);
  const [history, setHistory]       = useState<Vitals[]>([]);
  const [prevVitals, setPrev]       = useState<Vitals | undefined>(undefined);
  const [lastUpdate, setLastUpdate] = useState('');

  useEffect(() => {
    if (!token) return;
    fetch('/api/patients', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then((data: Patient[]) => {
        setPatients(data);
        if (data.length > 0) setSelected(data[0]);
      });
  }, [token]);

  useEffect(() => {
    if (!selected || !token) return;
    setHistory([]);
    fetch(`/api/vitals/${selected.id}?limit=30`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then((data: Vitals[]) => setHistory(data));
  }, [selected?.id, token]);

  useEffect(() => {
    if (!selected) return;
    const current = liveVitals[selected.id];
    if (!current) return;
    setHistory(prev => {
      const updated = [...prev, current].slice(-30);
      setPrev(updated[updated.length - 2]);
      return updated;
    });
    setLastUpdate(new Date().toLocaleTimeString());
  }, [liveVitals[selected?.id ?? 0]?.recorded_at]);

  const vitals        = selected ? (liveVitals[selected.id] || DEFAULT_VITALS) : DEFAULT_VITALS;
  const ml            = selected ? mlData[selected.id] : undefined;
  const patientAlerts = selected ? (alerts[selected.id] || []) : [];
  const status        = getOverallStatus(vitals);
  const banner        = STATUS_BANNER[status];

  return (
    <div className="min-h-screen flex flex-col bg-slate-900">
      <Navbar patientId={selected?.id} title="Family Dashboard" />

      <div className="flex-1 p-4 lg:p-6 space-y-4 max-w-7xl mx-auto w-full">

        {/* Patient selector (if multiple) */}
        {patients.length > 1 && (
          <div className="flex gap-2 flex-wrap">
            {patients.map(p => (
              <button
                key={p.id}
                onClick={() => setSelected(p)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  selected?.id === p.id
                    ? 'bg-violet-500 text-white'
                    : 'bg-slate-700 text-slate-300 hover:bg-slate-600'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>
        )}

        {selected ? (
          <>
            {/* Patient Info Banner */}
            <div className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl border ${banner.bg}`}>
              <div className="flex items-center gap-3">
                <div className="p-2 bg-slate-800 rounded-lg">
                  <Heart className={`w-5 h-5 ${banner.text}`} />
                </div>
                <div>
                  <p className="text-white font-semibold">{selected.name}</p>
                  <p className={`text-sm ${banner.text}`}>{banner.label}</p>
                </div>
              </div>
              <div className="flex items-center gap-4">
                {status === 'critical' && (
                  <div className="flex items-center gap-2 px-3 py-1.5 bg-red-500/20 rounded-lg border border-red-500/40">
                    <PhoneCall className="w-4 h-4 text-red-400 animate-pulse" />
                    <span className="text-red-400 text-xs font-bold">CALL EMERGENCY</span>
                  </div>
                )}
                {lastUpdate && <span className="text-xs text-slate-500">Updated: {lastUpdate}</span>}
              </div>
            </div>

            {/* Vitals */}
            <VitalsGrid vitals={vitals} prevVitals={prevVitals} />

            {/* ML Panel */}
            {ml && <MLPanel ml={ml} currentVitals={vitals} />}

            {/* Chart + Alerts */}
            <div className="grid lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <VitalsChart history={history} />
              </div>
              <div className="h-80 lg:h-auto">
                <AlertPanel patientId={selected.id} alerts={patientAlerts} />
              </div>
            </div>

            {/* Chat */}
            <div className="h-80">
              <ChatPanel
                patientId={selected.id}
                contacts={[{ id: selected.id, name: selected.name, email: selected.email, role: 'patient' }]}
              />
            </div>
          </>
        ) : (
          <div className="flex items-center justify-center h-64 text-slate-500">
            No patient linked to your account.
          </div>
        )}
      </div>

      {selected && <AIChat patientId={selected.id} currentVitals={vitals} ml={ml} />}
    </div>
  );
}
