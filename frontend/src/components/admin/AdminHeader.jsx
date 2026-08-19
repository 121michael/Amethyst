import { Menu, Shield } from 'lucide-react';
import { Link } from 'react-router-dom';

export default function AdminHeader({ title, onMenuToggle, systemStatus }) {
  const dateLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  return (
    <>
      <header className="admin-header">
        <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
          <button className="menu-toggle" onClick={onMenuToggle} aria-label="Open menu">
            <Menu size={20} />
          </button>
          <div>
            <h2>{title}</h2>
            <p className="date-line">{dateLabel}</p>
          </div>
        </div>
        <div className="header-actions">
          <Link to="/admin/audit-logs" className="btn btn-primary">
            <Shield size={16} />
            Run Security Audit
          </Link>
        </div>
      </header>
      <SystemStatusBar systemStatus={systemStatus} />
    </>
  );
}

export function SystemStatusBar({ systemStatus }) {
  const online = systemStatus?.infrastructureOnline !== false;
  const channels = systemStatus?.liveChannels ?? 7;
  return (
    <div className="system-status-bar">
      <div>
        <span className="status-dot" style={{ background: online ? 'var(--success)' : 'var(--error)' }} />
        <strong>{online ? 'Core Infrastructure Online' : 'Core Infrastructure Degraded'}</strong>
      </div>
      <div className="status-muted">Active Operations Terminals: {channels} Live Channels</div>
    </div>
  );
}
