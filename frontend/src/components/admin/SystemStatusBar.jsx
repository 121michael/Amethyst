import { useEffect, useState } from 'react';
import { getSystemStatus } from '../../api/dashboard';

export default function SystemStatusBar() {
  const [status, setStatus] = useState({
    infrastructureStatus: 'online',
    activeTerminals: 0,
  });

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const { data } = await getSystemStatus();
        if (!cancelled) setStatus(data);
      } catch {
        if (!cancelled) {
          setStatus({ infrastructureStatus: 'degraded', activeTerminals: 0 });
        }
      }
    }
    load();
    const id = setInterval(load, 30000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  const online = status.infrastructureStatus === 'online';

  return (
    <div className="system-status-bar">
      <div className="status-item">
        <span className="status-dot" style={{ background: online ? 'var(--success)' : 'var(--warning)' }} />
        <strong>{online ? 'Core Infrastructure Online' : 'Infrastructure Degraded'}</strong>
      </div>
      <div className="status-item">
        Active Operations Terminals:{' '}
        <strong>{status.activeTerminals ?? 0} Live Channels</strong>
      </div>
    </div>
  );
}
