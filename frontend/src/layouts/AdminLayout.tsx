import { useEffect, useState } from 'react';
import { Navigate, Outlet, useNavigate } from 'react-router-dom';
import AdminSidebar from '../components/admin/AdminSidebar';
import AdminHeader from '../components/admin/AdminHeader';
import { useAuth } from '../context/AuthContext';
import { dashboardApi } from '../api/client';
import { LoadingState } from '../components/admin/States';
import type { SystemStatus } from '../types';

interface AdminLayoutProps {
  title: string;
}

export default function AdminLayout({ title }: AdminLayoutProps) {
  const { user, loading, isAdmin } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && isAdmin) {
      dashboardApi
        .systemStatus()
        .then((res) => setSystemStatus(res.data))
        .catch(() => undefined);
    }
  }, [loading, isAdmin, title]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface">
        <LoadingState label="Authenticating administrator session..." />
      </div>
    );
  }

  if (!user) return <Navigate to="/login" replace />;

  if (!isAdmin) {
    const fallback =
      user.role === 'DENTIST'
        ? '/dentist/dashboard'
        : user.role === 'DENTAL_STAFF'
          ? '/staff/dashboard'
          : '/patient/dashboard';
    return <Navigate to={fallback} replace />;
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top_right,#efe7ff_0%,#f4f5f8_42%,#f7f8fb_100%)]">
      <AdminSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:pl-[260px]">
        <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-6 sm:px-6 lg:px-8">
          <AdminHeader
            title={title}
            onOpenSidebar={() => setSidebarOpen(true)}
            onSecurityAudit={() => navigate('/admin/audit-logs')}
            systemMessage={systemStatus?.message}
            channelsMessage={systemStatus?.channelsMessage}
          />
          <Outlet />
        </div>
      </div>
    </div>
  );
}
