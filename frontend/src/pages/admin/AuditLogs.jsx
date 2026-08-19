import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { auditApi } from '../../api/services';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '../../components/common/Feedback';

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState(null);
  const [q, setQ] = useState('');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await auditApi.list({ q: q || undefined, result: result || undefined });
      setLogs(data.logs);
      setSummary(data.summary);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load audit logs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(5, minmax(0, 1fr))' }}>
        <div className="stat-card"><div className="label">Total Events</div><div className="value">{summary?.total ?? '—'}</div></div>
        <div className="stat-card"><div className="label">Failed Logins</div><div className="value">{summary?.failedLogins ?? '—'}</div></div>
        <div className="stat-card"><div className="label">Account Changes</div><div className="value">{summary?.accountChanges ?? '—'}</div></div>
        <div className="stat-card"><div className="label">AI Config Changes</div><div className="value">{summary?.aiChanges ?? '—'}</div></div>
        <div className="stat-card"><div className="label">Sync Events</div><div className="value">{summary?.syncEvents ?? '—'}</div></div>
      </div>

      <section className="card">
        <div className="section-head">
          <h3>Audit Log</h3>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <div className="search-field">
              <Search size={16} />
              <input placeholder="Search actions, users, targets…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && load()} />
            </div>
            <select value={result} onChange={(e) => setResult(e.target.value)}>
              <option value="">All Results</option>
              <option value="success">Success</option>
              <option value="warning">Warning</option>
              <option value="failed">Failed</option>
              <option value="blocked">Blocked</option>
            </select>
            <button className="btn btn-primary" onClick={load}>Filter</button>
          </div>
        </div>

        {loading ? <LoadingState /> : error ? <ErrorState label={error} onRetry={load} /> : logs.length === 0 ? <EmptyState /> : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>User</th>
                  <th>Role</th>
                  <th>Action</th>
                  <th>Target</th>
                  <th>IP / Session</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((l) => (
                  <tr key={l.id}>
                    <td>{new Date(l.timestamp).toLocaleString()}</td>
                    <td>{l.user || '—'}</td>
                    <td>{l.role || '—'}</td>
                    <td>{l.action}</td>
                    <td>{l.target || '—'}</td>
                    <td>{l.ip || '—'}{l.sessionId ? ` / ${l.sessionId}` : ''}</td>
                    <td><StatusBadge status={l.result} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
