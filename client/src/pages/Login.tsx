import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Activity, Lock, Mail } from 'lucide-react';
import { useApp } from '../context/AppContext';

const DEMO_ACCOUNTS = [
  { label: 'Patient',       email: 'patient@demo.com',  role: 'patient', color: 'text-sky-400'   },
  { label: 'Patient 2',     email: 'patient2@demo.com', role: 'patient', color: 'text-sky-400'   },
  { label: 'Doctor',        email: 'doctor@demo.com',   role: 'doctor',  color: 'text-emerald-400'},
  { label: 'Doctor 2',      email: 'doctor2@demo.com',  role: 'doctor',  color: 'text-emerald-400'},
  { label: 'Family Member', email: 'family@demo.com',   role: 'family',  color: 'text-violet-400' },
  { label: 'Family 2',      email: 'family2@demo.com',  role: 'family',  color: 'text-violet-400' },
];

export default function Login() {
  const { login } = useApp();
  const navigate = useNavigate();
  const [email, setEmail]       = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) { setError(data.error || 'Login failed'); return; }
      login(data.user, data.token);
      navigate('/');
    } catch {
      setError('Cannot connect to server. Is the backend running?');
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(acc: (typeof DEMO_ACCOUNTS)[0]) {
    setEmail(acc.email);
    setPassword('demo123');
    setError('');
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900">
      <div className="w-full max-w-4xl grid md:grid-cols-2 gap-8">

        {/* Left — Branding */}
        <div className="flex flex-col justify-center space-y-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-sky-500/20 rounded-xl">
              <Activity className="w-8 h-8 text-sky-400" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white">VitalWatch</h1>
              <p className="text-slate-400 text-sm">Personal Health Monitoring System</p>
            </div>
          </div>

          <p className="text-slate-300 leading-relaxed">
            Real-time vital sign monitoring with instant emergency alerts for patients,
            doctors, and family members — all in one connected platform.
          </p>

          <div className="space-y-2">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-widest mb-3">
              Demo Accounts — password: demo123
            </p>
            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map(acc => (
                <button
                  key={acc.email}
                  onClick={() => fillDemo(acc)}
                  className="text-left px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 hover:border-slate-500 transition-all group"
                >
                  <span className={`text-xs font-semibold ${acc.color}`}>{acc.label}</span>
                  <p className="text-xs text-slate-400 group-hover:text-slate-300 truncate">{acc.email}</p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right — Login Form */}
        <div className="bg-slate-800 rounded-2xl p-8 border border-slate-700 shadow-2xl">
          <h2 className="text-xl font-semibold text-white mb-6">Sign in</h2>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm text-slate-400 mb-1">Email address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  required
                  placeholder="you@example.com"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm text-slate-400 mb-1">Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-900 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500 transition"
                />
              </div>
            </div>

            {error && (
              <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-red-400 text-sm">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-sky-500 hover:bg-sky-400 disabled:bg-sky-500/50 text-white font-semibold rounded-lg transition-colors"
            >
              {loading ? 'Signing in...' : 'Sign in'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
