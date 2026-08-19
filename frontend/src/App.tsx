import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import AdminLayout from './layouts/AdminLayout';
import LoginPage from './pages/LoginPage';
import DashboardOverview from './pages/admin/DashboardOverview';
import ManageUsersPage from './pages/admin/ManageUsersPage';
import ArchivedRecordsPage from './pages/admin/ArchivedRecordsPage';
import PatientRecordsPage from './pages/admin/PatientRecordsPage';
import SchedulePage from './pages/admin/SchedulePage';
import AnalyticsPage from './pages/admin/AnalyticsPage';
import AISettingsPage from './pages/admin/AISettingsPage';
import SyncDataPage from './pages/admin/SyncDataPage';
import AuditLogsPage from './pages/admin/AuditLogsPage';
import { LoadingState } from './components/admin/States';

function RolePlaceholder({ title }: { title: string }) {
  const { user, logout } = useAuth();
  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-6">
      <div className="max-w-md rounded-2xl border border-violet-100 bg-white p-8 text-center shadow-sm">
        <h1 className="font-display text-2xl font-bold text-amethyst-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-500">
          Signed in as {user?.firstName} {user?.lastName} ({user?.role}). Administrator routes are
          protected and unavailable to this role.
        </p>
        <button
          type="button"
          onClick={() => logout()}
          className="mt-5 rounded-xl bg-amethyst-700 px-4 py-2 text-sm font-semibold text-white"
        >
          Logout
        </button>
      </div>
    </div>
  );
}

function HomeRedirect() {
  const { user, loading, isAdmin } = useAuth();
  if (loading) return <LoadingState />;
  if (!user) return <Navigate to="/login" replace />;
  if (isAdmin) return <Navigate to="/admin/dashboard" replace />;
  if (user.role === 'DENTIST') return <Navigate to="/dentist/dashboard" replace />;
  if (user.role === 'DENTAL_STAFF') return <Navigate to="/staff/dashboard" replace />;
  return <Navigate to="/patient/dashboard" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<HomeRedirect />} />

            <Route element={<AdminLayout title="Dashboard Overview" />}>
              <Route path="/admin/dashboard" element={<DashboardOverview />} />
            </Route>
            <Route element={<AdminLayout title="Manage Users" />}>
              <Route path="/admin/users" element={<ManageUsersPage />} />
            </Route>
            <Route element={<AdminLayout title="Archived Registry Vault" />}>
              <Route path="/admin/archived-records" element={<ArchivedRecordsPage />} />
            </Route>
            <Route element={<AdminLayout title="Patient Records Vault" />}>
              <Route path="/admin/patient-records" element={<PatientRecordsPage />} />
            </Route>
            <Route element={<AdminLayout title="Clinic Schedule & Roster" />}>
              <Route path="/admin/schedule" element={<SchedulePage />} />
            </Route>
            <Route element={<AdminLayout title="General Operations Analytics" />}>
              <Route path="/admin/analytics" element={<AnalyticsPage />} />
            </Route>
            <Route element={<AdminLayout title="Amethyst AI Core Settings" />}>
              <Route path="/admin/ai-settings" element={<AISettingsPage />} />
            </Route>
            <Route element={<AdminLayout title="Cloud Data Synchronization" />}>
              <Route path="/admin/sync-data" element={<SyncDataPage />} />
            </Route>
            <Route element={<AdminLayout title="Security Audit" />}>
              <Route path="/admin/audit-logs" element={<AuditLogsPage />} />
            </Route>

            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/dentist/dashboard" element={<RolePlaceholder title="Dentist Dashboard" />} />
            <Route path="/staff/dashboard" element={<RolePlaceholder title="Staff Dashboard" />} />
            <Route path="/patient/dashboard" element={<RolePlaceholder title="Patient Dashboard" />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}
