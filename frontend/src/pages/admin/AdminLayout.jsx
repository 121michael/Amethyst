import { useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import AdminSidebar from '../../components/admin/AdminSidebar';
import AdminHeader from '../../components/admin/AdminHeader';
import SystemStatusBar from '../../components/admin/SystemStatusBar';
import LoadingState from '../../components/admin/LoadingState';

const TITLES = {
  '/admin/dashboard': 'Dashboard Overview',
  '/admin/users': 'Manage Users',
  '/admin/archived-records': 'Archived Records',
  '/admin/patient-records': 'Patient Records',
  '/admin/schedule': 'Clinic Schedule',
  '/admin/analytics': 'General Analytics',
  '/admin/ai-settings': 'Manage AI Settings',
  '/admin/sync-data': 'Sync Data',
  '/admin/audit-logs': 'Security Audit Logs',
};

export default function AdminLayout() {
  const { loading, isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  if (loading) return <LoadingState message="Verifying administrator session…" />;
  if (!isAuthenticated) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (!isAdmin) return <Navigate to="/" replace />;

  const title = TITLES[location.pathname] || 'Amethyst Admin';

  return (
    <div className="admin-shell">
      <AdminSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="admin-main">
        <AdminHeader title={title} onMenuToggle={() => setSidebarOpen((v) => !v)} />
        <SystemStatusBar />
        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
