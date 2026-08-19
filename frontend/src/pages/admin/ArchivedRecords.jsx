import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { X } from 'lucide-react';
import * as archivedApi from '../../api/archived';
import StatusBadge from '../../components/admin/StatusBadge';
import LoadingState from '../../components/admin/LoadingState';
import ErrorState from '../../components/admin/ErrorState';
import EmptyState from '../../components/admin/EmptyState';
import ConfirmationModal from '../../components/admin/ConfirmationModal';
import { useToast } from '../../components/admin/ToastNotification';

export default function ArchivedRecords() {
  const toast = useToast();
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [view, setView] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await archivedApi.listArchived();
      setRecords(data.records || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load archived records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openView = async (id) => {
    try {
      const { data } = await archivedApi.getArchived(id);
      setView(data.record);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load record.');
    }
  };

  const run = async () => {
    setBusy(true);
    try {
      const { data } = await confirm.action();
      toast.success(data.message || 'Done.');
      setConfirm(null);
      setView(null);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Archived Records</h2>
      </div>

      {records.length === 0 ? (
        <EmptyState title="Archive empty" message="There are no archived records at this time." />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Archived by</th>
                <th>Archived at</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.id}>
                  <td><strong>{r.name}</strong></td>
                  <td style={{ textTransform: 'capitalize' }}>{r.record_type}</td>
                  <td>{r.archived_by_name || '—'}</td>
                  <td>{r.archived_at ? format(new Date(r.archived_at), 'MMM d, yyyy HH:mm') : '—'}</td>
                  <td><StatusBadge status={r.status} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => openView(r.id)}>
                        View
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        onClick={() =>
                          setConfirm({
                            title: 'Restore record',
                            message: `Restore ${r.name} to active records?`,
                            action: () => archivedApi.restoreArchived(r.id),
                          })
                        }
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() =>
                          setConfirm({
                            title: 'Delete permanently',
                            message: `Permanently delete ${r.name}? This cannot be undone.`,
                            danger: true,
                            action: () => archivedApi.deleteArchived(r.id),
                          })
                        }
                      >
                        Delete Permanently
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {view && (
        <div className="modal-overlay">
          <div className="modal wide">
            <div className="modal-header">
              <h3>{view.name}</h3>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setView(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="detail-list">
                <div className="row"><span>Type</span><span>{view.record_type}</span></div>
                <div className="row"><span>Archived by</span><span>{view.archived_by_name || '—'}</span></div>
                <div className="row"><span>Archived at</span><span>{view.archived_at ? format(new Date(view.archived_at), 'PPp') : '—'}</span></div>
              </div>
              <h3 style={{ marginTop: '1rem', fontSize: '1rem' }}>Payload</h3>
              <pre
                style={{
                  background: '#faf8fc',
                  padding: '1rem',
                  borderRadius: 12,
                  overflow: 'auto',
                  fontSize: '0.8rem',
                }}
              >
                {JSON.stringify(view.payload, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      )}

      <ConfirmationModal
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        danger={confirm?.danger}
        loading={busy}
        confirmLabel={confirm?.danger ? 'Delete permanently' : 'Confirm'}
        onCancel={() => setConfirm(null)}
        onConfirm={run}
      />
    </div>
  );
}
