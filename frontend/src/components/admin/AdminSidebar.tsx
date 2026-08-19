import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Archive,
  FolderOpen,
  CalendarDays,
  BarChart3,
  Bot,
  CloudUpload,
  LogOut,
  Shield,
  Menu,
  X,
} from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '../../context/AuthContext';

const navItems = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/users', label: 'Manage User', icon: Users },
  { to: '/admin/archived-records', label: 'Archived Records', icon: Archive },
  { to: '/admin/patient-records', label: 'Patient Record', icon: FolderOpen },
  { to: '/admin/schedule', label: 'Update Schedule', icon: CalendarDays },
  { to: '/admin/analytics', label: 'General Analytics', icon: BarChart3 },
  { to: '/admin/ai-settings', label: 'Manage AI Settings', icon: Bot },
  { to: '/admin/sync-data', label: 'Sync Data', icon: CloudUpload },
];

interface AdminSidebarProps {
  open: boolean;
  onClose: () => void;
}

export default function AdminSidebar({ open, onClose }: AdminSidebarProps) {
  const { logout, user } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close sidebar overlay"
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={onClose}
        />
      )}
      <aside
        className={clsx(
          'fixed inset-y-0 left-0 z-50 flex w-[260px] flex-col bg-[linear-gradient(180deg,#4a1d8a_0%,#3b1570_55%,#2e1065_100%)] text-white shadow-2xl transition-transform duration-300 lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex items-start justify-between px-6 pb-2 pt-7">
          <div>
            <div className="font-display text-2xl font-extrabold tracking-wide">AMETHYST</div>
            <div className="mt-1 text-xs font-medium uppercase tracking-[0.18em] text-violet-200/90">
              Administrative Suite
            </div>
          </div>
          <button
            type="button"
            className="rounded-lg p-1 text-violet-100 hover:bg-white/10 lg:hidden"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <nav className="mt-6 flex-1 space-y-1 overflow-y-auto px-3 pb-4 scrollbar-thin">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200',
                    isActive
                      ? 'bg-white text-amethyst-800 shadow-md'
                      : 'text-violet-100 hover:bg-white/10'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <Icon
                      size={18}
                      className={isActive ? 'text-amethyst-700' : 'text-violet-200'}
                    />
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}

          <button
            type="button"
            onClick={handleLogout}
            className="mt-2 flex w-full items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium text-violet-100 transition hover:bg-white/10"
          >
            <LogOut size={18} className="text-violet-200" />
            Logout
          </button>
        </nav>

        <div className="border-t border-white/10 px-5 py-5">
          <div className="flex items-center gap-3">
            <div className="relative">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/15 font-display text-sm font-bold ring-2 ring-white/20">
                {user?.avatarInitials || 'HQ'}
              </div>
              <span className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-400 text-amethyst-900 ring-2 ring-[#3b1570]">
                <Shield size={9} />
              </span>
            </div>
            <div>
              <div className="text-sm font-semibold">System Root</div>
              <div className="text-xs text-violet-200">Global Admin</div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

export function MobileMenuButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center justify-center rounded-xl border border-violet-200 bg-white p-2 text-amethyst-700 shadow-sm lg:hidden"
      aria-label="Open menu"
    >
      <Menu size={18} />
    </button>
  );
}
