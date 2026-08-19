import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { RefreshCw, Upload, X } from 'lucide-react';
import * as syncApi from '../../api/sync';
import StatusBadge from '../../components/admin/StatusBadge';
import LoadingState from '../../components/admin/LoadingState';
import ErrorState from '../../components/admin/ErrorState';
import EmptyState from '../../components/admin/EmptyState';
import ConfirmationModal from '../../components/admin/ConfirmationModal';
import { useToast } from '../../components/admin/ToastNotification';

export default function SyncData() {
  const toast = useToast();
  const [status, setStatus] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [reviewDoc, setReviewDoc] = useState(null);
  const [reviewedData, setReviewedData] = useState({});
  const [confirmStore, setConfirmStore] = useState(false);
  const [overwriteConfirm, setOverwriteConfirm] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [statusRes, docsRes] = await Promise.all([
        syncApi.getSyncStatus(),
        syncApi.listDocuments(),
      ]);
      setStatus(statusRes.data);
      setDocuments(docsRes.data.documents || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load sync data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const startSync = async () => {
    setSyncing(true);
    try {
      const { data } = await syncApi.startSync({ branch_name: 'Main Branch' });
      toast.success(data.message || 'Sync completed.');
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Synchronization failed.');
    } finally {
      setSyncing(false);
    }
  };

  const onUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { data } = await syncApi.uploadDocument(file);
      toast.success(data.message || 'Document uploaded.');
      const extracted = data.document?.extracted_data || {};
      setReviewDoc(data.document);
      setReviewedData(typeof extracted === 'string' ? JSON.parse(extracted) : extracted);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Upload failed.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const openReview = (doc) => {
    const extracted = doc.extracted_data || {};
    setReviewDoc(doc);
    setReviewedData(typeof extracted === 'string' ? JSON.parse(extracted) : { ...extracted });
  };

  const confirmAndStore = async (overwrite = false) => {
    setBusy(true);
    try {
      const { data } = await syncApi.confirmDocument(reviewDoc.id, {
        reviewed_data: reviewedData,
        confirm_overwrite: overwrite,
      });
      toast.success(data.message || 'Data stored.');
      setConfirmStore(false);
      setOverwriteConfirm(false);
      setReviewDoc(null);
      await load();
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.requiresConfirmation) {
        setConfirmStore(false);
        setOverwriteConfirm(true);
        toast.warning(err.response.data.message);
      } else {
        toast.error(err.response?.data?.message || 'Failed to confirm document.');
      }
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="stack-gap">
      <div className="panel">
        <div className="panel-header">
          <h2>Synchronization Status</h2>
          <button type="button" className="btn btn-primary" onClick={startSync} disabled={syncing}>
            <RefreshCw size={16} />
            {syncing ? 'Syncing…' : 'Start Sync'}
          </button>
        </div>
        <div className="detail-list" style={{ marginBottom: '1rem' }}>
          <div className="row">
            <span>Database</span>
            <span>
              <StatusBadge
                status={status?.databaseOnline ? 'operational' : 'failed'}
                label={status?.databaseOnline ? 'Online' : 'Offline'}
              />
            </span>
          </div>
          <div className="row">
            <span>Current status</span>
            <span><StatusBadge status={status?.currentStatus || 'idle'} /></span>
          </div>
          <div className="row">
            <span>Last sync</span>
            <span>
              {status?.lastSync?.completed_at
                ? format(new Date(status.lastSync.completed_at), 'PPp')
                : 'Never'}
            </span>
          </div>
          <div className="row">
            <span>Records synced (last)</span>
            <span>{status?.lastSync?.records_synced ?? 0}</span>
          </div>
          <div className="row">
            <span>Total failed (all-time)</span>
            <span>{status?.totalFailed ?? 0}</span>
          </div>
        </div>
        <div className="sync-branches">
          {(status?.branches || []).map((b) => (
            <div className="branch-row" key={b.name}>
              <div>
                <strong>{b.name}</strong>
                <div style={{ fontSize: '0.78rem', color: 'var(--muted)' }}>
                  {b.lastSyncedAt ? `Last synced ${format(new Date(b.lastSyncedAt), 'MMM d, HH:mm')}` : 'Not synced yet'}
                </div>
              </div>
              <StatusBadge status={b.status} />
            </div>
          ))}
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Document Import</h2>
          <label className="btn btn-secondary" style={{ cursor: 'pointer' }}>
            <Upload size={16} />
            {uploading ? 'Uploading…' : 'Upload Document'}
            <input type="file" hidden accept=".txt,.json,.csv,.md" onChange={onUpload} disabled={uploading} />
          </label>
        </div>
        {documents.length === 0 ? (
          <EmptyState title="No documents" message="Upload a document to extract and review patient data." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Status</th>
                  <th>Uploaded by</th>
                  <th>When</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((d) => (
                  <tr key={d.id}>
                    <td>{d.file_name}</td>
                    <td><StatusBadge status={d.status} /></td>
                    <td>{d.uploaded_by_name || '—'}</td>
                    <td>{d.created_at ? format(new Date(d.created_at), 'MMM d, HH:mm') : '—'}</td>
                    <td>
                      {d.status === 'pending_review' && (
                        <button type="button" className="btn btn-sm btn-primary" onClick={() => openReview(d)}>
                          Review
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {reviewDoc && (
        <div className="modal-overlay">
          <div className="modal wide">
            <div className="modal-header">
              <h3>Review extracted data — {reviewDoc.file_name}</h3>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setReviewDoc(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="form-grid">
                {Object.keys(reviewedData).length === 0 ? (
                  <p style={{ color: 'var(--muted)' }}>No structured fields extracted. Add fields manually if needed.</p>
                ) : (
                  Object.entries(reviewedData).map(([key, value]) => (
                    <div className="form-field" key={key}>
                      <label>{key.replace(/_/g, ' ')}</label>
                      <input
                        value={value ?? ''}
                        onChange={(e) => setReviewedData({ ...reviewedData, [key]: e.target.value })}
                      />
                    </div>
                  ))
                )}
                {!reviewedData.full_name && !reviewedData.name && (
                  <div className="form-field">
                    <label>full name</label>
                    <input
                      value={reviewedData.full_name || ''}
                      onChange={(e) => setReviewedData({ ...reviewedData, full_name: e.target.value })}
                    />
                  </div>
                )}
              </div>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-ghost" onClick={() => setReviewDoc(null)}>Cancel</button>
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => setConfirmStore(true)}>
                Confirm & Store
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmationModal
        open={confirmStore}
        title="Store reviewed data"
        message="Confirm storing the reviewed extracted data into PostgreSQL?"
        loading={busy}
        confirmLabel="Store data"
        onCancel={() => setConfirmStore(false)}
        onConfirm={() => confirmAndStore(false)}
      />

      <ConfirmationModal
        open={overwriteConfirm}
        title="Overwrite existing patient?"
        message="An existing patient record was found. Confirm overwrite to proceed."
        danger
        loading={busy}
        confirmLabel="Overwrite & store"
        onCancel={() => setOverwriteConfirm(false)}
        onConfirm={() => confirmAndStore(true)}
      />
    </div>
  );
}
