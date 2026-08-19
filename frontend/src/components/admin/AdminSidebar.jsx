import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Archive,
  ClipboardList,
  CalendarDays,
  BarChart3,
  Bot,
  RefreshCw,
  LogOut,
  Shield,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from './ToastNotification';
import clsx from 'clsx';

const NAV = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/users', label: 'Manage User', icon: Users },
  { to: '/admin/archived-records', label: 'Archived Records', icon: Archive },
  { to: '/admin/patient-records', label: 'Patient Record', icon: ClipboardList },
  { to: '/admin/schedule', label: 'Update Schedule', icon: CalendarDays },
  { to: '/admin/analytics', label: 'General Analytics', icon: BarChart3 },
  { to: '/admin/ai-settings', label: 'Manage AI Settings', icon: Bot },
  { to: '/admin/sync-data', label: 'Sync Data', icon: RefreshCw },
];

export default function AdminSidebar({ open, onClose }) {
  const { logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    toast.success('Signed out of Amethyst Administrative Suite.');
    navigate('/login');
  };

  return (
    <>
      <div
        className={clsx('sidebar-overlay', open && 'visible')}
        onClick={onClose}
        aria-hidden
      />
      <aside className={clsx('admin-sidebar', open && 'open')}>
        <div className="sidebar-brand">
          <div className="brand-mark">AMETHYST</div>
          <div className="brand-sub">Administrative Suite</div>
        </div>

        <nav className="sidebar-nav">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => clsx('nav-item', isActive && 'active')}
              onClick={onClose}
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
          <button type="button" className="nav-item" onClick={handleLogout}>
            <LogOut size={18} />
            Logout
          </button>
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-avatar">
            HQ
            <span className="shield" title="Elevated privileges">
              <Shield size={8} color="#fff" />
            </span>
          </div>
          <div className="sidebar-user-meta">
            <div className="name">System Root</div>
            <div className="role">Global Admin</div>
          </div>
        </div>
      </aside>
    </>
  );
}
