import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { Alert, Message, MLAnalysis, User, Vitals, VitalsUpdate } from '../types';

interface AppContextValue {
  user: User | null;
  token: string | null;
  login: (user: User, token: string) => void;
  logout: () => void;
  socket: Socket | null;
  liveVitals: Record<number, Vitals>;
  mlData: Record<number, MLAnalysis>;
  alerts: Record<number, Alert[]>;
  unreadCount: (patientId: number) => number;
  markAllRead: (patientId: number) => void;
  messages: Record<number, Message[]>;
  addMessage: (msg: Message) => void;
}

const AppContext = createContext<AppContextValue>(null!);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser]     = useState<User | null>(() => {
    try { return JSON.parse(localStorage.getItem('vw_user') || 'null'); } catch { return null; }
  });
  const [token, setToken]   = useState<string | null>(() => localStorage.getItem('vw_token'));
  const [socket, setSocket] = useState<Socket | null>(null);
  const [liveVitals, setLiveVitals] = useState<Record<number, Vitals>>({});
  const [mlData, setMlData]         = useState<Record<number, MLAnalysis>>({});
  const [alerts, setAlerts]         = useState<Record<number, Alert[]>>({});
  const [messages, setMessages]     = useState<Record<number, Message[]>>({});
  const socketRef = useRef<Socket | null>(null);

  function login(u: User, t: string) {
    setUser(u); setToken(t);
    localStorage.setItem('vw_user', JSON.stringify(u));
    localStorage.setItem('vw_token', t);
  }

  function logout() {
    socketRef.current?.disconnect();
    setUser(null); setToken(null); setSocket(null);
    setLiveVitals({}); setMlData({}); setAlerts({}); setMessages({});
    localStorage.removeItem('vw_user');
    localStorage.removeItem('vw_token');
  }

  useEffect(() => {
    if (!token || !user) return;

    const s = io('http://localhost:5000', { auth: { token } });
    socketRef.current = s;
    setSocket(s);

    s.on('vitals_update', (data: VitalsUpdate) => {
      setLiveVitals(prev => ({ ...prev, [data.patient_id]: data.vitals }));
      if (data.ml) setMlData(prev => ({ ...prev, [data.patient_id]: data.ml }));
      if (data.alerts.length > 0) {
        setAlerts(prev => ({
          ...prev,
          [data.patient_id]: [...data.alerts, ...(prev[data.patient_id] || [])].slice(0, 50),
        }));
      }
    });

    s.on('alert_created', (newAlerts: Alert[]) => {
      if (!newAlerts.length) return;
      const pid = newAlerts[0].patient_id;
      setAlerts(prev => ({
        ...prev,
        [pid]: [...newAlerts, ...(prev[pid] || [])].slice(0, 50),
      }));
    });

    s.on('new_message', (msg: Message) => {
      setMessages(prev => ({
        ...prev,
        [msg.patient_id]: [...(prev[msg.patient_id] || []), msg],
      }));
    });

    return () => { s.disconnect(); };
  }, [token, user?.id]);

  function unreadCount(patientId: number) {
    return (alerts[patientId] || []).filter(a => !a.is_read).length;
  }

  function markAllRead(patientId: number) {
    setAlerts(prev => ({
      ...prev,
      [patientId]: (prev[patientId] || []).map(a => ({ ...a, is_read: 1 })),
    }));
  }

  function addMessage(msg: Message) {
    setMessages(prev => ({
      ...prev,
      [msg.patient_id]: [...(prev[msg.patient_id] || []), msg],
    }));
  }

  return (
    <AppContext.Provider value={{
      user, token, login, logout, socket,
      liveVitals, mlData,
      alerts, unreadCount, markAllRead,
      messages, addMessage,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export const useApp = () => useContext(AppContext);
