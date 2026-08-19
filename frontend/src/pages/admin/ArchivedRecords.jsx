import { useEffect, useState } from 'react';
import { archivedApi } from '../../api/services';
import { EmptyState, ErrorState, LoadingState, StatusBadge, useConfirm } from '../../components/common/Feedback';
import { useToast } from '../../context/ToastContext';

export default function ArchivedRecords() {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [view, setView] = useState(null);
  const toast = useToast();
  const { confirm, modal } = useConfirm();

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await archivedApi.list();
      setRecords(data.records);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load archived records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const restore = async (id) => {
    const ok = await confirm({ title: 'Restore Record', message: 'Restore this record and make it available again?', confirmLabel: 'Restore' });
    if (!ok) return;
    try {
      const res = await archivedApi.restore(id);
      toast.success(res.data.message);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Restore failed');
    }
  };

  const remove = async (id) => {
    const ok = await confirm({
      title: 'Delete Permanently',
      message: 'Are you sure you want to permanently delete this record? This cannot be undone.',
      confirmLabel: 'Delete Permanently',
      danger: true,
    });
    if (!ok) return;
    try {
      const res = await archivedApi.remove(id);
      toast.success(res.data.message);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Delete failed');
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState label={error} onRetry={load} />;

  return (
    <div className="card">
      {modal}
      <div className="section-head">
        <h3>Archived Registry Vault</h3>
      </div>
      {records.length === 0 ? <EmptyState label="Vault is empty." /> : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Record ID</th>
                <th>Name</th>
                <th>Record Type</th>
                <th>Archived Date</th>
                <th>Archived By</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id}>
                  <td>{r.recordId.slice(0, 8)}…</td>
                  <td>{r.name}</td>
                  <td>{r.recordType}</td>
                  <td>{new Date(r.archivedDate).toLocaleString()}</td>
                  <td>{r.archivedBy}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>
                    <div className="action-menu">
                      <button className="btn btn-ghost btn-sm" onClick={() => setView(r)}>View</button>
                      <button className="btn btn-secondary btn-sm" onClick={() => restore(r.id)}>Restore</button>
                      <button className="btn btn-danger btn-sm" onClick={() => remove(r.id)}>Delete Permanently</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view && (
        <div className="modal-backdrop" onClick={() => setView(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Archived Record</h3>
            <p><strong>Name:</strong> {view.name}</p>
            <p><strong>Type:</strong> {view.recordType}</p>
            <p><strong>Archived:</strong> {new Date(view.archivedDate).toLocaleString()}</p>
            <p><strong>By:</strong> {view.archivedBy}</p>
            <pre style={{ background: '#f8f6fb', padding: 12, borderRadius: 10, overflow: 'auto' }}>
              {JSON.stringify(view.payload, null, 2)}
            </pre>
            <div className="modal-actions">
              <button className="btn btn-primary" onClick={() => setView(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
