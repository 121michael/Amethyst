import { Navigate, Route, Routes } from 'react-router-dom';
import AdminLayout from './components/admin/AdminLayout';
import DashboardOverview from './pages/admin/DashboardOverview';
import ManageUsers from './pages/admin/ManageUsers';
import ArchivedRecords from './pages/admin/ArchivedRecords';
import PatientRecords from './pages/admin/PatientRecords';
import ClinicSchedule from './pages/admin/ClinicSchedule';
import GeneralAnalytics from './pages/admin/GeneralAnalytics';
import AISettings from './pages/admin/AISettings';
import SyncData from './pages/admin/SyncData';
import AuditLogs from './pages/admin/AuditLogs';
import LoginPage from './pages/LoginPage';
import { useAuth } from './context/AuthContext';

function Unauthorized() {
  const { logout } = useAuth();
  return (
    <div className="login-page">
      <div className="login-card">
        <h1>Access Denied</h1>
        <p className="subtitle">Administrator privileges are required to access Amethyst Administrative Suite.</p>
        <button className="btn btn-primary" style={{ width: '100%' }} onClick={() => { logout(); window.location.href = '/login'; }}>
          Return to Login
        </button>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/unauthorized" element={<Unauthorized />} />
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
      <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
    </Routes>
  );
}
