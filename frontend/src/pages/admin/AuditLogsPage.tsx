import { useEffect, useState } from 'react';
import { auditApi } from '../../api/client';
import type { AuditLog } from '../../types';
import DashboardCard from '../../components/admin/DashboardCard';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '../../components/admin/States';
import { Activity, AlertTriangle, Ban, ShieldAlert } from 'lucide-react';

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [summary, setSummary] = useState<{
    total: number;
    failed: number;
    blocked: number;
    warnings: number;
    recentLogins: number;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [logsRes, summaryRes] = await Promise.all([
        auditApi.list({ limit: 200, result: filter || undefined }),
        auditApi.summary(),
      ]);
      setLogs(logsRes.data);
      setSummary(summaryRes.data);
    } catch {
      setError('Failed to load security audit logs.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [filter]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
        <h2 className="font-display text-xl font-bold">Security Audit</h2>
        <p className="text-sm text-slate-500">
          Login activity, account changes, AI configuration changes, and administrative actions
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {['', 'SUCCESS', 'WARNING', 'FAILED', 'BLOCKED'].map((f) => (
            <button
              key={f || 'all'}
              type="button"
              onClick={() => setFilter(f)}
              className={`rounded-xl px-3.5 py-2 text-sm font-semibold ${
                filter === f ? 'bg-amethyst-700 text-white' : 'bg-violet-50 text-amethyst-800'
              }`}
            >
              {f || 'All'}
            </button>
          ))}
        </div>
      </section>

      {summary && (
        <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <DashboardCard title="Events (7 days)" value={summary.total} icon={Activity} accent="purple" />
          <DashboardCard title="Failed" value={summary.failed} icon={ShieldAlert} accent="rose" />
          <DashboardCard title="Blocked" value={summary.blocked} icon={Ban} accent="amber" />
          <DashboardCard title="Warnings" value={summary.warnings} icon={AlertTriangle} accent="amber" />
        </section>
      )}

      {loading ? (
        <LoadingState label="Compiling audit trail..." />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : logs.length === 0 ? (
        <EmptyState title="No audit events" />
      ) : (
        <section className="overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-sm">
          <div className="border-b border-violet-100 px-5 py-4">
            <h3 className="font-display text-lg font-bold">Audit Log</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-violet-50/70 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Action</th>
                  <th className="px-4 py-3">Target</th>
                  <th className="px-4 py-3">IP / Session</th>
                  <th className="px-4 py-3">Result</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id} className="border-t border-violet-50">
                    <td className="px-4 py-3 whitespace-nowrap">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      {log.actor
                        ? `${log.actor.firstName} ${log.actor.lastName}`
                        : 'System'}
                    </td>
                    <td className="px-4 py-3">{log.actorRole || log.actor?.role || '—'}</td>
                    <td className="px-4 py-3 font-medium">{log.action}</td>
                    <td className="px-4 py-3">{log.target || '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {log.ipAddress || log.sessionInfo || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={log.result} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
