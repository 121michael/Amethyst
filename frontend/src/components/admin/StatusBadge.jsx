import clsx from 'clsx';

export default function StatusBadge({ status, label }) {
  const text = label || status || 'unknown';
  const key = String(status || '').toLowerCase();

  const variant = (() => {
    if (['success', 'active', 'operational', 'online', 'synced', 'healthy', 'completed', 'confirmed'].includes(key)) {
      return 'success';
    }
    if (['warning', 'pending', 'pending_review', 'running', 'degraded'].includes(key)) {
      return 'warning';
    }
    if (['failed', 'danger', 'suspended', 'rejected', 'error', 'deleted'].includes(key)) {
      return 'danger';
    }
    if (['blocked', 'info', 'verified'].includes(key)) {
      return 'info';
    }
    if (['archived', 'cancelled', 'idle', 'muted'].includes(key)) {
      return 'muted';
    }
    return 'muted';
  })();

  return <span className={clsx('badge', `badge-${variant}`)}>{text}</span>;
}
