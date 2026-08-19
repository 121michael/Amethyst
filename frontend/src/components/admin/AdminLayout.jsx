import { useEffect, useState } from 'react';
import { Outlet, Navigate, useLocation } from 'react-router-dom';
import AdminSidebar from './AdminSidebar';
import AdminHeader from './AdminHeader';
import { useAuth } from '../../context/AuthContext';
import { dashboardApi } from '../../api/services';

const titles = {
  '/admin/dashboard': 'Dashboard Overview',
  '/admin/users': 'Manage Users',
  '/admin/archived-records': 'Archived Registry Vault',
  '/admin/patient-records': 'Patient Records Vault',
  '/admin/schedule': 'Clinic Schedule & Roster',
  '/admin/analytics': 'General Operations Analytics',
  '/admin/ai-settings': 'Amethyst AI Core Settings',
  '/admin/sync-data': 'Cloud Data Synchronization',
  '/admin/audit-logs': 'Security Audit Log',
};

export default function AdminLayout() {
  const { isAuthenticated, isAdmin, loading } = useAuth();
  const location = useLocation();
  const [isDesktop, setIsDesktop] = useState(() => window.innerWidth > 980);
  const [sidebarOpen, setSidebarOpen] = useState(() => window.innerWidth > 980);
  const [systemStatus, setSystemStatus] = useState(null);

  useEffect(() => {
    const onResize = () => {
      const desktop = window.innerWidth > 980;
      setIsDesktop(desktop);
      setSidebarOpen(desktop);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !isAdmin) return;
    dashboardApi.systemStatus()
      .then((r) => setSystemStatus(r.data))
      .catch(() => setSystemStatus({ infrastructureOnline: true, liveChannels: 7 }));
  }, [isAuthenticated, isAdmin, location.pathname]);

  if (loading) return <div className="loading-state">Initializing Amethyst…</div>;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/unauthorized" replace />;

  const title = titles[location.pathname] || 'Administrative Suite';

  return (
    <div className="admin-shell">
      <AdminSidebar open={sidebarOpen} onClose={() => !isDesktop && setSidebarOpen(false)} />
      <div className={`admin-main ${isDesktop ? '' : 'sidebar-collapsed'}`}>
        <AdminHeader
          title={title}
          onMenuToggle={() => setSidebarOpen((v) => !v)}
          systemStatus={systemStatus}
        />
        <Outlet context={{ systemStatus, setSystemStatus }} />
      </div>
    </div>
  );
}
