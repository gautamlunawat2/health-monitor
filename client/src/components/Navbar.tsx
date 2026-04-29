import { Activity, Bell, LogOut } from 'lucide-react';
import { useApp } from '../context/AppContext';

const ROLE_COLORS: Record<string, string> = {
  patient: 'bg-sky-500/20 text-sky-400',
  doctor:  'bg-emerald-500/20 text-emerald-400',
  family:  'bg-violet-500/20 text-violet-400',
};

interface NavbarProps {
  patientId?: number;
  title?: string;
}

export default function Navbar({ patientId, title }: NavbarProps) {
  const { user, logout, unreadCount } = useApp();
  const unread = patientId ? unreadCount(patientId) : 0;

  return (
    <nav className="bg-slate-900 border-b border-slate-800 px-6 py-3 flex items-center justify-between sticky top-0 z-50">
      <div className="flex items-center gap-3">
        <Activity className="w-6 h-6 text-sky-400" />
        <span className="font-bold text-white text-lg">VitalWatch</span>
        {title && <span className="text-slate-400 text-sm hidden sm:block">— {title}</span>}
      </div>

      <div className="flex items-center gap-4">
        {unread > 0 && (
          <div className="relative">
            <Bell className="w-5 h-5 text-amber-400 animate-pulse" />
            <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-xs w-4 h-4 flex items-center justify-center rounded-full font-bold">
              {unread > 9 ? '9+' : unread}
            </span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${ROLE_COLORS[user?.role || 'patient']}`}>
            {user?.role?.toUpperCase()}
          </span>
          <span className="text-slate-300 text-sm hidden sm:block">{user?.name}</span>
        </div>

        <button
          onClick={logout}
          className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
          title="Sign out"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </nav>
  );
}
