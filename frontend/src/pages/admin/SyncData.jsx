import { useEffect, useState } from 'react';
import { CloudUpload, RefreshCw } from 'lucide-react';
import { syncApi } from '../../api/services';
import { EmptyState, ErrorState, LoadingState, StatusBadge, useConfirm } from '../../components/common/Feedback';
import { useToast } from '../../context/ToastContext';

export default function SyncData() {
  const [status, setStatus] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [reviewDoc, setReviewDoc] = useState(null);
  const [reviewed, setReviewed] = useState({});
  const [textInput, setTextInput] = useState('Name: Juan Sample\nPhone: +63-917-555-0101\nEmail: juan.sample@email.com\nAge: 30\nSex: M');
  const toast = useToast();
  const { confirm, modal } = useConfirm();

  const load = async () => {
    setLoading(true);
    try {
      const [st, docs] = await Promise.all([syncApi.status(), syncApi.documents()]);
      setStatus(st.data);
      setDocuments(docs.data.documents);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load sync status');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const startSync = async () => {
    const ok = await confirm({
      title: 'Start Synchronization',
      message: 'Synchronize approved patient data across participating clinic branches?',
      confirmLabel: 'Sync Data',
    });
    if (!ok) return;
    setSyncing(true);
    try {
      const res = await syncApi.start();
      toast.success(res.data.message || 'Data synchronized successfully.');
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const uploadText = async () => {
    try {
      const formData = new FormData();
      const blob = new Blob([textInput], { type: 'text/plain' });
      formData.append('document', blob, 'intake-scan.txt');
      const res = await syncApi.upload(formData);
      toast.success(res.data.message);
      setReviewed(res.data.extracted || {});
      setReviewDoc(res.data.document);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Upload failed');
    }
  };

  const saveCorrections = async () => {
    try {
      await syncApi.review(reviewDoc.id, reviewed);
      toast.success('Corrections saved.');
    } catch (e) {
      toast.error(e.response?.data?.message || 'Save failed');
    }
  };

  const confirmStore = async (overwrite = false) => {
    try {
      const res = await syncApi.confirm(reviewDoc.id, overwrite);
      toast.success(res.data.message);
      setReviewDoc(null);
      load();
    } catch (e) {
      if (e.response?.status === 409 && e.response.data?.requiresConfirmation) {
        const ok = await confirm({
          title: 'Existing Record Found',
          message: 'A matching patient already exists. Confirm to overwrite existing data?',
          confirmLabel: 'Overwrite & Store',
          danger: true,
        });
        if (ok) confirmStore(true);
      } else {
        toast.error(e.response?.data?.message || 'Confirm failed');
      }
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState label={error} onRetry={load} />;

  return (
    <div>
      {modal}
      <section className="card sync-hero" style={{ marginBottom: 16 }}>
        <div className="cloud-icon"><CloudUpload size={34} /></div>
        <h3 style={{ margin: '0 0 8px', fontFamily: 'var(--font-display)' }}>Cloud Data Synchronization</h3>
        <p style={{ color: 'var(--text-secondary)', maxWidth: 560, margin: '0 auto 18px' }}>
          Centralized branch synchronization for approved patient data. Review extracted documents before storing to PostgreSQL-compatible clinic storage.
        </p>
        <button className="btn btn-primary" onClick={startSync} disabled={syncing}>
          <RefreshCw size={16} /> {syncing ? 'Synchronizing…' : '+ Start Sync'}
        </button>
      </section>

      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <div className="stat-card"><div className="label">Database Connection</div><div className="value" style={{ fontSize: '1.2rem' }}><StatusBadge status={status?.connectionStatus || 'online'} /></div></div>
        <div className="stat-card"><div className="label">Last Synchronization</div><div className="value" style={{ fontSize: '1rem' }}>{status?.lastSyncAt ? new Date(status.lastSyncAt).toLocaleString() : '—'}</div></div>
        <div className="stat-card"><div className="label">Records Synchronized</div><div className="value">{status?.recordsSynced || 0}</div></div>
        <div className="stat-card"><div className="label">Failed Sync Count</div><div className="value">{status?.failedCount || 0}</div></div>
      </div>

      <section className="card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginTop: 0 }}>Branch Synchronization Status</h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th>Branch</th><th>Status</th><th>Records</th></tr>
            </thead>
            <tbody>
              {(status?.branches || []).map((b) => (
                <tr key={b.name}>
                  <td>{b.name}</td>
                  <td><StatusBadge status={b.status} /></td>
                  <td>{b.records}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card">
        <div className="section-head">
          <h3>Document Intake & Review</h3>
        </div>
        <p style={{ color: 'var(--text-secondary)' }}>
          Upload or scan → extract text → review → correct → confirm → store. Existing records are never overwritten without confirmation.
        </p>
        <textarea rows={6} value={textInput} onChange={(e) => setTextInput(e.target.value)} style={{ width: '100%', borderRadius: 12, border: '1px solid var(--border)', padding: 12, marginBottom: 12 }} />
        <button className="btn btn-primary" onClick={uploadText}>Upload / Extract Document</button>

        <div style={{ marginTop: 20 }}>
          <h4>Recent Documents</h4>
          {documents.length === 0 ? <EmptyState label="No documents uploaded yet." /> : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr><th>Filename</th><th>Status</th><th>Uploaded</th><th>Action</th></tr>
                </thead>
                <tbody>
                  {documents.map((d) => (
                    <tr key={d.id}>
                      <td>{d.filename}</td>
                      <td><StatusBadge status={d.status} /></td>
                      <td>{new Date(d.created_at).toLocaleString()}</td>
                      <td>
                        {d.status !== 'confirmed' && (
                          <button className="btn btn-ghost btn-sm" onClick={() => {
                            setReviewDoc(d);
                            setReviewed(JSON.parse(d.reviewed_data || '{}'));
                          }}>Review</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {reviewDoc && (
        <div className="modal-backdrop" onClick={() => setReviewDoc(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h3>Review Extracted Information</h3>
            <div className="form-grid" style={{ marginTop: 12 }}>
              {['fullName', 'email', 'phone', 'age', 'sex'].map((key) => (
                <div className="form-field" key={key}>
                  <label>{key}</label>
                  <input value={reviewed[key] ?? ''} onChange={(e) => setReviewed({ ...reviewed, [key]: e.target.value })} />
                </div>
              ))}
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setReviewDoc(null)}>Cancel</button>
              <button className="btn btn-secondary" onClick={saveCorrections}>Save Corrections</button>
              <button className="btn btn-primary" onClick={() => confirmStore(false)}>Confirm & Store</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
