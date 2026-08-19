import { useEffect, useState } from 'react';
import { aiSettingsApi } from '../../api/services';
import { ErrorState, LoadingState, useConfirm } from '../../components/common/Feedback';
import { useToast } from '../../context/ToastContext';

export default function AISettings() {
  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const toast = useToast();
  const { confirm, modal } = useConfirm();

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await aiSettingsApi.list();
      setSettings(data.settings);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load AI settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const toggle = async (setting) => {
    const next = !setting.enabled;
    const ok = await confirm({
      title: 'Confirm AI Configuration Change',
      message: `Are you sure you want to ${next ? 'enable' : 'disable'} “${setting.name}”? This change will be logged.`,
      confirmLabel: next ? 'Enable' : 'Disable',
      danger: !next,
    });
    if (!ok) return;
    try {
      const res = await aiSettingsApi.update(setting.id, { enabled: next });
      toast.success(res.data.message || 'AI settings updated successfully.');
      setSettings((list) => list.map((s) => (s.id === setting.id ? { ...s, enabled: next } : s)));
    } catch (e) {
      toast.error(e.response?.data?.message || 'Update failed');
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState label={error} onRetry={load} />;

  return (
    <div>
      {modal}
      <section className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginTop: 0 }}>Amethyst AI Configuration</h3>
        <p style={{ color: 'var(--text-secondary)', marginBottom: 0 }}>
          Configure AI-powered diagnostic support, reminders, waiting-time prediction, chatbot availability,
          and scheduled system updates. Every change is confirmed and audited.
        </p>
      </section>
      <div className="ai-grid">
        {settings.map((s) => (
          <div className="card ai-card" key={s.id}>
            <div>
              <h3 style={{ margin: '0 0 8px', fontFamily: 'var(--font-display)', fontSize: '1.05rem' }}>{s.name}</h3>
              <p style={{ margin: 0, color: 'var(--text-secondary)', lineHeight: 1.5 }}>{s.description}</p>
            </div>
            <button
              type="button"
              className={`toggle ${s.enabled ? 'on' : ''}`}
              aria-pressed={s.enabled}
              onClick={() => toggle(s)}
              title={s.enabled ? 'Enabled' : 'Disabled'}
            >
              <span />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
