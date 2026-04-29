import { useEffect, useState } from 'react';
import { Users, Activity } from 'lucide-react';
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

const STATUS_DOT: Record<string, string> = {
  normal: 'bg-emerald-400', warning: 'bg-amber-400 animate-pulse', critical: 'bg-red-400 animate-pulse',
};

export default function DoctorDashboard() {
  const { token, liveVitals, mlData, alerts } = useApp();
  const [patients, setPatients]       = useState<Patient[]>([]);
  const [selected, setSelected]       = useState<Patient | null>(null);
  const [history, setHistory]         = useState<Vitals[]>([]);
  const [prevVitals, setPrev]         = useState<Vitals | undefined>(undefined);
  const [lastUpdate, setLastUpdate]   = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);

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

  return (
    <div className="min-h-screen flex flex-col bg-slate-900">
      <Navbar patientId={selected?.id} title="Doctor Dashboard" />

      <div className="flex flex-1 overflow-hidden">

        {/* Sidebar — Patient List */}
        <aside className={`${sidebarOpen ? 'w-64' : 'w-0'} shrink-0 transition-all duration-300 bg-slate-800 border-r border-slate-700 overflow-hidden flex flex-col`}>
          <div className="p-4 border-b border-slate-700">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-sky-400" />
              <span className="font-semibold text-white text-sm">My Patients</span>
              <span className="ml-auto text-xs bg-slate-700 px-2 py-0.5 rounded-full text-slate-300">{patients.length}</span>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto scrollbar-thin py-2">
            {patients.map(p => {
              const pVitals = liveVitals[p.id] || DEFAULT_VITALS;
              const pStatus = getOverallStatus(pVitals);
              const unread  = (alerts[p.id] || []).filter(a => !a.is_read).length;
              const pRisk   = mlData[p.id]?.riskScore;
              return (
                <button
                  key={p.id}
                  onClick={() => setSelected(p)}
                  className={`w-full text-left px-4 py-3 hover:bg-slate-700 transition-colors border-l-2 ${
                    selected?.id === p.id ? 'border-sky-500 bg-slate-700/50' : 'border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full shrink-0 ${STATUS_DOT[pStatus]}`} />
                    <span className="text-sm text-white font-medium truncate">{p.name}</span>
                    {unread > 0 && (
                      <span className="ml-auto shrink-0 text-xs bg-red-500 text-white px-1.5 py-0.5 rounded-full">{unread}</span>
                    )}
                  </div>
                  <div className="mt-1 pl-4 flex items-center gap-3 text-xs text-slate-400">
                    <span>HR: {Math.round(pVitals.heart_rate)}</span>
                    <span>SpO2: {Math.round(pVitals.spo2)}%</span>
                    {pRisk !== undefined && (
                      <span className={`ml-auto font-semibold ${pRisk >= 75 ? 'text-red-400' : pRisk >= 45 ? 'text-amber-400' : 'text-emerald-400'}`}>
                        AI: {pRisk}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto p-4 lg:p-6 space-y-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(s => !s)}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition-colors"
            >
              <Users className="w-4 h-4" />
            </button>
            {selected ? (
              <>
                <Activity className="w-4 h-4 text-sky-400" />
                <h2 className="font-semibold text-white">{selected.name}</h2>
                <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                  getOverallStatus(vitals) === 'critical' ? 'bg-red-500/20 text-red-400' :
                  getOverallStatus(vitals) === 'warning'  ? 'bg-amber-500/20 text-amber-400' :
                  'bg-emerald-500/20 text-emerald-400'
                }`}>{getOverallStatus(vitals).toUpperCase()}</span>
                {lastUpdate && <span className="text-xs text-slate-500 ml-auto">Updated: {lastUpdate}</span>}
              </>
            ) : (
              <p className="text-slate-400">Select a patient from the sidebar</p>
            )}
          </div>

          {selected && (
            <>
              <VitalsGrid vitals={vitals} prevVitals={prevVitals} />

              {ml && <MLPanel ml={ml} currentVitals={vitals} />}

              <div className="grid lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2">
                  <VitalsChart history={history} />
                </div>
                <div className="h-80 lg:h-auto">
                  <AlertPanel patientId={selected.id} alerts={patientAlerts} />
                </div>
              </div>

              <div className="h-80">
                <ChatPanel
                  patientId={selected.id}
                  contacts={[{ id: selected.id, name: selected.name, email: selected.email, role: 'patient' }]}
                />
              </div>
            </>
          )}

          {!selected && patients.length === 0 && (
            <div className="flex items-center justify-center h-64 text-slate-500">
              No patients assigned to your account.
            </div>
          )}
        </main>
      </div>

      {selected && <AIChat patientId={selected.id} currentVitals={vitals} ml={ml} />}
    </div>
  );
}
