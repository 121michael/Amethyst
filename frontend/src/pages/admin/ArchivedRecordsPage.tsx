import { useEffect, useState } from 'react';
import { archivedApi } from '../../api/client';
import type { ArchivedRecord } from '../../types';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '../../components/admin/States';
import ConfirmationModal from '../../components/admin/ConfirmationModal';
import { useToast } from '../../context/ToastContext';

export default function ArchivedRecordsPage() {
  const [records, setRecords] = useState<ArchivedRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [viewing, setViewing] = useState<ArchivedRecord | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ArchivedRecord | null>(null);
  const { push } = useToast();

  async function load() {
    setLoading(true);
    setError('');
    try {
      const { data } = await archivedApi.list();
      setRecords(data);
    } catch {
      setError('Failed to load archived records.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function restore(id: string) {
    try {
      await archivedApi.restore(id);
      push('Record restored successfully.');
      await load();
    } catch {
      push('Failed to restore record.', 'error');
    }
  }

  async function permanentDelete() {
    if (!confirmDelete) return;
    try {
      await archivedApi.remove(confirmDelete.id);
      push('Record permanently deleted.');
      setConfirmDelete(null);
      await load();
    } catch {
      push('Failed to delete record.', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
        <h2 className="font-display text-xl font-bold text-slate-900">Archived Registry Vault</h2>
        <p className="text-sm text-slate-500">
          Restore or permanently purge archived users and clinical records
        </p>
      </section>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : records.length === 0 ? (
        <EmptyState title="Vault is empty" description="No archived records at this time." />
      ) : (
        <section className="overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-violet-50/70 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Record ID</th>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Record Type</th>
                  <th className="px-4 py-3">Archived Date</th>
                  <th className="px-4 py-3">Archived By</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.id} className="border-t border-violet-50">
                    <td className="px-4 py-3 font-mono text-xs">{r.recordId.slice(0, 12)}…</td>
                    <td className="px-4 py-3 font-medium">{r.name}</td>
                    <td className="px-4 py-3">{r.recordType}</td>
                    <td className="px-4 py-3">{new Date(r.archivedAt).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      {r.archivedBy
                        ? `${r.archivedBy.firstName} ${r.archivedBy.lastName}`
                        : 'System'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                          onClick={() => restore(r.id)}
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          className="rounded-lg border border-violet-200 px-2.5 py-1 text-xs font-semibold text-amethyst-800"
                          onClick={() => setViewing(r)}
                        >
                          View
                        </button>
                        <button
                          type="button"
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white"
                          onClick={() => setConfirmDelete(r)}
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
        </section>
      )}

      {viewing && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/40 p-4">
          <div className="max-h-[80vh] w-full max-w-lg overflow-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex justify-between">
              <h3 className="font-display text-lg font-bold">{viewing.name}</h3>
              <button type="button" onClick={() => setViewing(null)}>
                ×
              </button>
            </div>
            <pre className="mt-4 overflow-auto rounded-xl bg-slate-50 p-3 text-xs">
              {JSON.stringify(viewing.originalData || viewing, null, 2)}
            </pre>
          </div>
        </div>
      )}

      <ConfirmationModal
        open={!!confirmDelete}
        title="Delete permanently?"
        message="Are you sure you want to permanently delete this record? This cannot be undone."
        danger
        confirmLabel="Delete Permanently"
        onCancel={() => setConfirmDelete(null)}
        onConfirm={permanentDelete}
      />
    </div>
  );
}
