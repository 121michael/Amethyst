import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { listAiSettings, updateAiSetting } from '../../api/aiSettings';
import LoadingState from '../../components/admin/LoadingState';
import ErrorState from '../../components/admin/ErrorState';
import EmptyState from '../../components/admin/EmptyState';
import ConfirmationModal from '../../components/admin/ConfirmationModal';
import StatusBadge from '../../components/admin/StatusBadge';
import { useToast } from '../../components/admin/ToastNotification';

export default function AISettings() {
  const toast = useToast();
  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await listAiSettings();
      setSettings(data.settings || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load AI settings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const requestToggle = (setting) => {
    const next = !setting.enabled;
    setConfirm({
      setting,
      next,
      title: next ? 'Enable AI feature' : 'Disable AI feature',
      message: `${next ? 'Enable' : 'Disable'} “${setting.label}”? Changes apply immediately across Amethyst.`,
    });
  };

  const applyToggle = async () => {
    setBusy(true);
    try {
      const { data } = await updateAiSetting(confirm.setting.key, { enabled: confirm.next });
      toast.success(data.message || 'AI setting updated.');
      setConfirm(null);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update setting.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (settings.length === 0) return <EmptyState title="No AI settings" message="No configurable AI modules found." />;

  return (
    <div className="stack-gap">
      <div className="ai-grid">
        {settings.map((s) => (
          <article key={s.id} className="card ai-card">
            <div className="ai-card-top">
              <div>
                <h3>{s.label}</h3>
                <p>{s.description}</p>
              </div>
              <button
                type="button"
                className={`toggle ${s.enabled ? 'on' : ''}`}
                onClick={() => requestToggle(s)}
                aria-pressed={s.enabled}
                aria-label={`Toggle ${s.label}`}
              >
                <span className="toggle-knob" />
              </button>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <StatusBadge status={s.enabled ? 'active' : 'archived'} label={s.enabled ? 'Enabled' : 'Disabled'} />
              <span style={{ fontSize: '0.75rem', color: 'var(--muted)' }}>
                {s.updated_at
                  ? `Updated ${format(new Date(s.updated_at), 'MMM d')} by ${s.updated_by_name || 'system'}`
                  : 'Never updated'}
              </span>
            </div>
          </article>
        ))}
      </div>

      <ConfirmationModal
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        loading={busy}
        confirmLabel="Save change"
        onCancel={() => setConfirm(null)}
        onConfirm={applyToggle}
      />
    </div>
  );
}
