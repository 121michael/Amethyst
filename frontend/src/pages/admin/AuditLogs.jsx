import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { ShieldCheck, AlertTriangle, Ban, CheckCircle2 } from 'lucide-react';
import { listAuditLogs, runSecurityAudit } from '../../api/audit';
import DashboardCard from '../../components/admin/DashboardCard';
import StatusBadge from '../../components/admin/StatusBadge';
import LoadingState from '../../components/admin/LoadingState';
import ErrorState from '../../components/admin/ErrorState';
import EmptyState from '../../components/admin/EmptyState';
import { useToast } from '../../components/admin/ToastNotification';

export default function AuditLogs() {
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState(null);
  const [report, setReport] = useState(null);
  const [q, setQ] = useState('');
  const [resultFilter, setResultFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (q) params.q = q;
      if (resultFilter) params.result = resultFilter;
      const { data } = await listAuditLogs(params);
      setLogs(data.logs || []);
      setSummary(data.summary || null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load audit logs.');
    } finally {
      setLoading(false);
    }
  }, [q, resultFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const runAudit = async () => {
    setRunning(true);
    try {
      const { data } = await runSecurityAudit();
      setReport(data.report);
      setLogs(data.logs || []);
      toast.success(data.message || 'Security audit completed.');
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Security audit failed.');
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="stack-gap">
      <div className="panel">
        <div className="panel-header">
          <h2>Security Overview</h2>
          <button type="button" className="btn btn-primary" onClick={runAudit} disabled={running}>
            <ShieldCheck size={16} />
            {running ? 'Running audit…' : 'Run Security Audit'}
          </button>
        </div>

        {summary && (
          <div className="stats-grid">
            <DashboardCard icon={CheckCircle2} label="Events Today" value={summary.today} accent="#7c3aed" />
            <DashboardCard icon={AlertTriangle} label="Failed (7d)" value={summary.failed_week} accent="#d97706" />
            <DashboardCard icon={Ban} label="Failed Logins (24h)" value={summary.failed_logins_24h} accent="#dc2626" />
            <DashboardCard icon={ShieldCheck} label="Role Changes (7d)" value={summary.role_changes_week} accent="#2563eb" />
          </div>
        )}

        {report && (
          <div className="section-gap" style={{ marginTop: '1rem', padding: '1rem', background: '#faf8fc', borderRadius: 12 }}>
            <strong>Last audit report</strong>
            <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 8, fontSize: '0.88rem' }}>
              <span>Overall: <StatusBadge status={report.overall === 'healthy' ? 'success' : 'warning'} label={report.overall} /></span>
              <span>Failed logins 24h: {report.failedLogins24h}</span>
              <span>Pending accounts: {report.pendingAccounts}</span>
              <span>Suspended: {report.suspendedAccounts}</span>
              <span>AI config changes 7d: {report.aiConfigChanges7d}</span>
              <span>Failed syncs 7d: {report.failedSyncs7d}</span>
            </div>
          </div>
        )}
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Audit Trail</h2>
        </div>
        <div className="toolbar">
          <input
            className="search-input"
            placeholder="Search actions, targets, users…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
          />
          <select
            className="search-input"
            value={resultFilter}
            onChange={(e) => setResultFilter(e.target.value)}
          >
            <option value="">All results</option>
            <option value="success">Success</option>
            <option value="warning">Warning</option>
            <option value="failed">Failed</option>
            <option value="blocked">Blocked</option>
          </select>
          <button type="button" className="btn btn-secondary" onClick={load}>
            Apply
          </button>
        </div>

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : logs.length === 0 ? (
          <EmptyState title="No audit events" message="No logs match the current filters." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>When</th>
                  <th>User</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>Result</th>
                  <th>IP</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td>{log.created_at ? format(new Date(log.created_at), 'MMM d, HH:mm:ss') : '—'}</td>
                    <td>{log.user_name || 'System'}</td>
                    <td>{log.action}</td>
                    <td>{log.target || '—'}</td>
                    <td>
                      <StatusBadge
                        status={log.result}
                        label={
                          log.result === 'success'
                            ? 'Success'
                            : log.result === 'warning'
                              ? 'Warning'
                              : log.result === 'failed'
                                ? 'Failed'
                                : log.result === 'blocked'
                                  ? 'Blocked'
                                  : log.result
                        }
                      />
                    </td>
                    <td>{log.ip_address || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
