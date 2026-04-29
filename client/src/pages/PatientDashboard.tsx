import { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Contact, Vitals } from '../types';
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
  normal:   { bg: 'bg-emerald-500/10 border-emerald-500/30', text: 'text-emerald-400', label: 'All Vitals Normal' },
  warning:  { bg: 'bg-amber-500/10 border-amber-500/30',     text: 'text-amber-400',   label: 'Warning — Vitals Need Attention' },
  critical: { bg: 'bg-red-500/15 border-red-500/40',         text: 'text-red-400',     label: 'CRITICAL — Emergency Alert Active' },
};

export default function PatientDashboard() {
  const { user, token, liveVitals, mlData, alerts } = useApp();
  const pid = user!.id;

  const [history, setHistory]       = useState<Vitals[]>([]);
  const [prevVitals, setPrev]       = useState<Vitals | undefined>(undefined);
  const [contacts, setContacts]     = useState<Contact[]>([]);
  const [lastUpdate, setLastUpdate] = useState('');

  const vitals       = liveVitals[pid] || DEFAULT_VITALS;
  const ml           = mlData[pid];
  const patientAlerts = alerts[pid] || [];
  const status = getOverallStatus(vitals);
  const banner = STATUS_BANNER[status];

  useEffect(() => {
    if (!token) return;
    fetch(`/api/vitals/${pid}?limit=30`, { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json()).then((data: Vitals[]) => setHistory(data));
    fetch('/api/patients', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json()).then((data: Contact[]) => setContacts(data));
  }, [pid, token]);

  useEffect(() => {
    const current = liveVitals[pid];
    if (!current) return;
    setHistory(prev => {
      const updated = [...prev, current].slice(-30);
      setPrev(updated[updated.length - 2]);
      return updated;
    });
    setLastUpdate(new Date().toLocaleTimeString());
  }, [liveVitals[pid]?.recorded_at]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-900">
      <Navbar patientId={pid} title={`${user!.name}'s Dashboard`} />

      <div className="flex-1 p-4 lg:p-6 space-y-4 max-w-7xl mx-auto w-full">

        {/* Status Banner */}
        <div className={`flex items-center justify-between px-4 py-2.5 rounded-xl border ${banner.bg}`}>
          <div className="flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${status === 'normal' ? 'bg-emerald-400' : status === 'warning' ? 'bg-amber-400 animate-pulse' : 'bg-red-400 animate-pulse'}`} />
            <span className={`font-semibold text-sm ${banner.text}`}>{banner.label}</span>
          </div>
          {lastUpdate && <span className="text-xs text-slate-500">Last updated: {lastUpdate}</span>}
        </div>

        {/* Vitals Grid */}
        <VitalsGrid vitals={vitals} prevVitals={prevVitals} />

        {/* ML Panel */}
        {ml && <MLPanel ml={ml} currentVitals={vitals} />}

        {/* Chart + Alerts */}
        <div className="grid lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <VitalsChart history={history} />
          </div>
          <div className="h-80 lg:h-auto">
            <AlertPanel patientId={pid} alerts={patientAlerts} />
          </div>
        </div>

        {/* Chat */}
        {contacts.length > 0 && (
          <div className="h-80">
            <ChatPanel patientId={pid} contacts={contacts} />
          </div>
        )}
      </div>

      <AIChat patientId={pid} currentVitals={vitals} ml={ml} />
    </div>
  );
}
