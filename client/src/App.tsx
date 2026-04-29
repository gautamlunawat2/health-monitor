import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppProvider, useApp } from './context/AppContext';
import Login from './pages/Login';
import PatientDashboard from './pages/PatientDashboard';
import DoctorDashboard from './pages/DoctorDashboard';
import FamilyDashboard from './pages/FamilyDashboard';

function ProtectedRoutes() {
  const { user } = useApp();
  if (!user) return <Navigate to="/login" replace />;

  return (
    <Routes>
      {user.role === 'patient' && <Route path="/" element={<PatientDashboard />} />}
      {user.role === 'doctor'  && <Route path="/" element={<DoctorDashboard />} />}
      {user.role === 'family'  && <Route path="/" element={<FamilyDashboard />} />}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginRoute />} />
          <Route path="/*"    element={<ProtectedRoutes />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

function LoginRoute() {
  const { user } = useApp();
  if (user) return <Navigate to="/" replace />;
  return <Login />;
}
