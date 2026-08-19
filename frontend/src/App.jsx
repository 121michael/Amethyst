import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import LoginPage from './pages/auth/LoginPage';
import AdminLayout from './pages/admin/AdminLayout';
import DashboardOverview from './pages/admin/DashboardOverview';
import ManageUsers from './pages/admin/ManageUsers';
import ArchivedRecords from './pages/admin/ArchivedRecords';
import PatientRecords from './pages/admin/PatientRecords';
import ClinicSchedule from './pages/admin/ClinicSchedule';
import GeneralAnalytics from './pages/admin/GeneralAnalytics';
import AISettings from './pages/admin/AISettings';
import SyncData from './pages/admin/SyncData';
import AuditLogs from './pages/admin/AuditLogs';
import LoadingState from './components/admin/LoadingState';

function RootRedirect() {
  const { loading, isAuthenticated, isAdmin, user } = useAuth();
  if (loading) return <LoadingState message="Initializing Amethyst…" />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (isAdmin) return <Navigate to="/admin/dashboard" replace />;
  const map = {
    dentist: '/dentist/dashboard',
    staff: '/staff/dashboard',
    patient: '/patient/dashboard',
  };
  return <Navigate to={map[user?.role] || '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<Navigate to="dashboard" replace />} />
        <Route path="dashboard" element={<DashboardOverview />} />
        <Route path="users" element={<ManageUsers />} />
        <Route path="archived-records" element={<ArchivedRecords />} />
        <Route path="patient-records" element={<PatientRecords />} />
        <Route path="schedule" element={<ClinicSchedule />} />
        <Route path="analytics" element={<GeneralAnalytics />} />
        <Route path="ai-settings" element={<AISettings />} />
        <Route path="sync-data" element={<SyncData />} />
        <Route path="audit-logs" element={<AuditLogs />} />
      </Route>
      <Route path="/" element={<RootRedirect />} />
      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
