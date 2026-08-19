import { useEffect, useState } from 'react';
import { Bot, Brain, Bell, Timer, MessageSquare, RefreshCw } from 'lucide-react';
import { aiSettingsApi } from '../../api/client';
import type { AISetting } from '../../types';
import { ErrorState, LoadingState } from '../../components/admin/States';
import ConfirmationModal from '../../components/admin/ConfirmationModal';
import { useToast } from '../../context/ToastContext';

const icons: Record<string, typeof Bot> = {
  amethyst_ai_core: Bot,
  predictive_diagnostics: Brain,
  automated_reminders: Bell,
  waiting_time_prediction: Timer,
  ai_chatbot: MessageSquare,
  scheduled_system_updates: RefreshCw,
};

export default function AISettingsPage() {
  const [settings, setSettings] = useState<AISetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<{ key: string; enabled: boolean; label: string } | null>(
    null
  );
  const { push } = useToast();

  async function load() {
    setLoading(true);
    setError('');
    try {
      const { data } = await aiSettingsApi.list();
      setSettings(data);
    } catch {
      setError('Failed to load AI settings.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function confirmToggle() {
    if (!pending) return;
    try {
      await aiSettingsApi.update(pending.key, { enabled: pending.enabled, confirm: true });
      push('AI settings updated successfully.');
      setPending(null);
      await load();
    } catch (err: unknown) {
      push(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to update AI settings',
        'error'
      );
    }
  }

  if (loading) return <LoadingState label="Loading Amethyst AI Core..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
        <h2 className="font-display text-xl font-bold">Amethyst AI Core Settings</h2>
        <p className="text-sm text-slate-500">
          Configure AI-powered clinic services. Changes require confirmation and are audited.
        </p>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {settings.map((setting) => {
          const Icon = icons[setting.key] || Bot;
          return (
            <div
              key={setting.id}
              className="animate-fade-up rounded-2xl border border-violet-100 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="rounded-xl bg-amethyst-50 p-3 text-amethyst-700">
                    <Icon size={20} />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-bold text-slate-900">{setting.label}</h3>
                    <p className="mt-1 text-sm text-slate-500">{setting.description}</p>
                  </div>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  {setting.enabled ? 'Enabled' : 'Disabled'}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setPending({
                      key: setting.key,
                      enabled: !setting.enabled,
                      label: setting.label,
                    })
                  }
                  className={`relative h-7 w-12 rounded-full transition ${
                    setting.enabled ? 'bg-amethyst-600' : 'bg-slate-300'
                  }`}
                  aria-label={`Toggle ${setting.label}`}
                >
                  <span
                    className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition ${
                      setting.enabled ? 'left-5.5 right-0.5 left-auto translate-x-0' : 'left-0.5'
                    }`}
                    style={{ left: setting.enabled ? '1.35rem' : '0.125rem' }}
                  />
                </button>
              </div>
            </div>
          );
        })}
      </section>

      <ConfirmationModal
        open={!!pending}
        title="Confirm AI configuration change"
        message={`Are you sure you want to ${pending?.enabled ? 'enable' : 'disable'} “${pending?.label}”? This change will be saved to the database and logged.`}
        confirmLabel="Save Change"
        onCancel={() => setPending(null)}
        onConfirm={confirmToggle}
      />
    </div>
  );
}
