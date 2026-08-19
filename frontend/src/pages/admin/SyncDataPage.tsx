import { useEffect, useState } from 'react';
import { Cloud, Upload } from 'lucide-react';
import { syncApi } from '../../api/client';
import type { SyncStatus } from '../../types';
import { ErrorState, LoadingState, StatusBadge } from '../../components/admin/States';
import ConfirmationModal from '../../components/admin/ConfirmationModal';
import { useToast } from '../../context/ToastContext';

interface SyncDocument {
  id: string;
  fileName: string;
  extractedText?: string | null;
  extractedData?: Record<string, string> | null;
  reviewedData?: Record<string, string> | null;
  status: string;
}

export default function SyncDataPage() {
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [docs, setDocs] = useState<SyncDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [reviewDoc, setReviewDoc] = useState<SyncDocument | null>(null);
  const [editedData, setEditedData] = useState<Record<string, string>>({});
  const [overwritePrompt, setOverwritePrompt] = useState<{
    docId: string;
    finalData: Record<string, string>;
  } | null>(null);
  const { push } = useToast();

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [statusRes, docsRes] = await Promise.all([syncApi.status(), syncApi.documents()]);
      setStatus(statusRes.data);
      setDocs(docsRes.data);
    } catch {
      setError('Failed to load synchronization status.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function startSync() {
    setSyncing(true);
    try {
      await syncApi.start();
      push('Data synchronized successfully.');
      await load();
    } catch {
      push('Synchronization failed.', 'error');
    } finally {
      setSyncing(false);
    }
  }

  async function onUpload(file: File) {
    try {
      const { data } = await syncApi.upload(file);
      push(data.message || 'Document uploaded for review.');
      setReviewDoc(data.document);
      setEditedData(data.document.extractedData || {});
      await load();
    } catch {
      push('Upload failed.', 'error');
    }
  }

  async function confirmDoc(overwriteConfirmed = false) {
    if (!reviewDoc) return;
    try {
      await syncApi.confirmDocument(reviewDoc.id, {
        finalData: editedData,
        overwriteConfirmed,
      });
      push('Approved data stored successfully.');
      setReviewDoc(null);
      setOverwritePrompt(null);
      await load();
    } catch (err: unknown) {
      const res = (err as { response?: { status?: number; data?: { requiresOverwriteConfirmation?: boolean } } })
        ?.response;
      if (res?.status === 409 && res.data?.requiresOverwriteConfirmation) {
        setOverwritePrompt({ docId: reviewDoc.id, finalData: editedData });
        return;
      }
      push('Failed to confirm document.', 'error');
    }
  }

  if (loading) return <LoadingState label="Checking cloud synchronization channels..." />;
  if (error || !status) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-3xl border border-violet-100 bg-white p-8 shadow-sm">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-amethyst-100/70 blur-2xl" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="rounded-2xl bg-gradient-to-br from-amethyst-700 to-amethyst-500 p-4 text-white shadow-lg shadow-amethyst-500/30">
              <Cloud size={32} />
            </div>
            <div>
              <h2 className="font-display text-2xl font-bold">Cloud Data Synchronization</h2>
              <p className="mt-1 max-w-xl text-sm text-slate-500">
                Synchronize approved patient data across participating clinic branches. Scanned
                documents require review before storage.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={startSync}
            className="rounded-xl bg-gradient-to-r from-amethyst-700 to-amethyst-500 px-5 py-3 text-sm font-semibold text-white shadow-md disabled:opacity-60"
          >
            {syncing ? 'Syncing...' : '+ Start Sync'}
          </button>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric label="Database Connection" value={status.connectionStatus} />
        <Metric
          label="Last Synchronization"
          value={
            status.lastSyncTime ? new Date(status.lastSyncTime).toLocaleString() : 'Never'
          }
        />
        <Metric label="Current Status" value={status.currentStatus} />
        <Metric label="Records Synchronized" value={String(status.recordsSynced)} />
        <Metric label="Failed Sync Count" value={String(status.failedCount)} />
        <Metric label="Pending Documents" value={String(status.pendingDocuments)} />
      </section>

      <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
        <h3 className="font-display text-lg font-bold">Branch Synchronization Status</h3>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {status.branchStatus.map((b) => (
            <div key={b.branch} className="rounded-xl border border-violet-100 p-4">
              <div className="font-semibold">{b.branch}</div>
              <div className="mt-2">
                <StatusBadge status={b.status} />
              </div>
              <div className="mt-2 text-xs text-slate-500">
                {b.lastSync ? new Date(b.lastSync).toLocaleString() : 'No sync yet'}
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-lg font-bold">Document Scan & Review</h3>
            <p className="text-sm text-slate-500">
              Upload → extract → review → correct → confirm → store in PostgreSQL
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-violet-200 px-4 py-2.5 text-sm font-semibold text-amethyst-800">
            <Upload size={16} /> Upload / Scan Document
            <input
              type="file"
              accept=".txt,.csv,.json,.md"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onUpload(file);
              }}
            />
          </label>
        </div>
        <div className="mt-4 space-y-2">
          {docs.length === 0 ? (
            <p className="text-sm text-slate-500">No scanned documents yet.</p>
          ) : (
            docs.map((d) => (
              <div
                key={d.id}
                className="flex flex-col gap-2 rounded-xl border border-violet-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="font-medium">{d.fileName}</div>
                  <div className="mt-1">
                    <StatusBadge status={d.status} />
                  </div>
                </div>
                {d.status === 'PENDING_REVIEW' && (
                  <button
                    type="button"
                    className="rounded-lg bg-amethyst-700 px-3 py-1.5 text-xs font-semibold text-white"
                    onClick={() => {
                      setReviewDoc(d);
                      setEditedData(d.reviewedData || d.extractedData || {});
                    }}
                  >
                    Review
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </section>

      {reviewDoc && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/40 p-4">
          <div className="max-h-[85vh] w-full max-w-lg overflow-auto rounded-2xl bg-white p-6 shadow-2xl">
            <h3 className="font-display text-xl font-bold">Review Extracted Information</h3>
            <p className="mt-1 text-sm text-slate-500">{reviewDoc.fileName}</p>
            <div className="mt-4 space-y-3">
              {Object.keys(editedData).length === 0 ? (
                <p className="text-sm text-slate-500">No structured fields extracted.</p>
              ) : (
                Object.entries(editedData).map(([key, value]) => (
                  <label key={key} className="block text-sm">
                    <span className="mb-1 block font-medium capitalize text-slate-600">{key}</span>
                    <input
                      className="w-full rounded-xl border border-violet-200 px-3 py-2"
                      value={value}
                      onChange={(e) => setEditedData({ ...editedData, [key]: e.target.value })}
                    />
                  </label>
                ))
              )}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewDoc(null)}
                className="rounded-xl border px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => confirmDoc(false)}
                className="rounded-xl bg-amethyst-700 px-4 py-2 text-sm font-semibold text-white"
              >
                Confirm & Store
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmationModal
        open={!!overwritePrompt}
        title="Overwrite existing record?"
        message="An existing patient record was found. Confirm to overwrite with the reviewed data. Records are never overwritten without confirmation."
        danger
        confirmLabel="Confirm Overwrite"
        onCancel={() => setOverwritePrompt(null)}
        onConfirm={() => confirmDoc(true)}
      />
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-violet-100 bg-white p-4 shadow-sm">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</div>
      <div className="mt-2 font-display text-xl font-bold text-slate-900">{value}</div>
    </div>
  );
}
