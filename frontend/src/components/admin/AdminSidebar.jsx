import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Archive,
  FolderHeart,
  CalendarDays,
  BarChart3,
  Bot,
  CloudCog,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { authApi } from '../../api/services';

const links = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/users', label: 'Manage User', icon: Users },
  { to: '/admin/archived-records', label: 'Archived Records', icon: Archive },
  { to: '/admin/patient-records', label: 'Patient Record', icon: FolderHeart },
  { to: '/admin/schedule', label: 'Update Schedule', icon: CalendarDays },
  { to: '/admin/analytics', label: 'General Analytics', icon: BarChart3 },
  { to: '/admin/ai-settings', label: 'Manage AI Settings', icon: Bot },
  { to: '/admin/sync-data', label: 'Sync Data', icon: CloudCog },
];

export default function AdminSidebar({ open, onClose }) {
  const { logout } = useAuth();

  const handleLogout = async () => {
    try { await authApi.logout(); } catch { /* ignore */ }
    logout();
    window.location.href = '/login';
  };

  return (
    <>
      <div className={`sidebar-overlay ${open ? 'open' : ''}`} onClick={onClose} />
      <aside className={`admin-sidebar ${open ? '' : 'closed'}`}>
        <div className="sidebar-brand">
          <h1>AMETHYST</h1>
          <p>Administrative Suite</p>
        </div>
        <nav className="sidebar-nav">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}
              onClick={onClose}
            >
              <Icon size={18} />
              <span>{label}</span>
            </NavLink>
          ))}
          <button type="button" className="sidebar-link" onClick={handleLogout} style={{ background: 'transparent', border: 'none', textAlign: 'left' }}>
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </nav>
        <div className="sidebar-footer">
          <div className="avatar-hq">
            HQ
            <span className="shield" title="Security verified">
              <ShieldCheck size={10} color="#fff" />
            </span>
          </div>
          <div className="meta">
            <strong>System Root</strong>
            <span>Global Admin</span>
          </div>
        </div>
      </aside>
    </>
  );
}
