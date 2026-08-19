import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Plus, Search } from 'lucide-react';
import { patientsApi } from '../../api/client';
import type { Patient } from '../../types';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '../../components/admin/States';
import ConfirmationModal from '../../components/admin/ConfirmationModal';
import { useToast } from '../../context/ToastContext';

export default function PatientRecordsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<Patient | null>(null);
  const [detail, setDetail] = useState<Record<string, unknown> | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [confirm, setConfirm] = useState<{
    title: string;
    message: string;
    danger?: boolean;
    action: () => Promise<void>;
  } | null>(null);
  const { push } = useToast();

  async function load(search = q) {
    setLoading(true);
    setError('');
    try {
      const { data } = await patientsApi.list(search || undefined);
      setPatients(data);
    } catch {
      setError('Failed to load patient records.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function openDetail(id: string) {
    const { data } = await patientsApi.get(id);
    setSelected(data);
    setDetail(data);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">Patient Records Vault</h2>
            <p className="text-sm text-slate-500">Patient Search Registry Array</p>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amethyst-700 to-amethyst-500 px-4 py-2.5 text-sm font-semibold text-white"
          >
            <Plus size={16} /> Add New Patient
          </button>
        </div>
        <form
          className="mt-4 flex flex-col gap-2 sm:flex-row"
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            load(q);
          }}
        >
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search patient by name, ID, phone, or keyword"
              className="w-full rounded-xl border border-violet-200 py-2.5 pl-10 pr-3 text-sm outline-none ring-amethyst-400 focus:ring-2"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-amethyst-700 px-4 py-2.5 text-sm font-semibold text-white"
          >
            Search
          </button>
        </form>
      </section>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : patients.length === 0 ? (
        <EmptyState title="No patients found" />
      ) : (
        <section className="overflow-hidden rounded-2xl border border-violet-100 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="bg-violet-50/70 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Patient ID</th>
                  <th className="px-4 py-3">Full Name</th>
                  <th className="px-4 py-3">Contact Number</th>
                  <th className="px-4 py-3">Age / Sex</th>
                  <th className="px-4 py-3">Last Treatment</th>
                  <th className="px-4 py-3">Record Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody>
                {patients.map((p) => (
                  <tr key={p.id} className="border-t border-violet-50">
                    <td className="px-4 py-3 font-mono text-xs">{p.patientCode}</td>
                    <td className="px-4 py-3 font-medium">
                      {p.firstName} {p.lastName}
                    </td>
                    <td className="px-4 py-3">{p.phone || '—'}</td>
                    <td className="px-4 py-3">
                      {p.age ?? '—'} / {p.sex || '—'}
                    </td>
                    <td className="px-4 py-3">{p.lastTreatment || '—'}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.recordStatus} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="rounded-lg border border-violet-200 px-2.5 py-1 text-xs font-semibold text-amethyst-800"
                          onClick={() => openDetail(p.id)}
                        >
                          View
                        </button>
                        <button
                          type="button"
                          className="rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-semibold text-white"
                          onClick={() =>
                            setConfirm({
                              title: 'Archive patient?',
                              message: 'Are you sure you want to archive this account?',
                              action: async () => {
                                await patientsApi.archive(p.id);
                                push('Patient archived successfully.');
                                await load();
                              },
                            })
                          }
                        >
                          Archive
                        </button>
                        <button
                          type="button"
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white"
                          onClick={() =>
                            setConfirm({
                              title: 'Delete permanently?',
                              message: 'Are you sure you want to permanently delete this record?',
                              danger: true,
                              action: async () => {
                                await patientsApi.remove(p.id);
                                push('Patient record deleted.');
                                await load();
                              },
                            })
                          }
                        >
                          Delete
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

      {detail && selected && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/40 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex justify-between">
              <div>
                <h3 className="font-display text-xl font-bold">
                  {selected.firstName} {selected.lastName}
                </h3>
                <p className="text-sm text-slate-500">{selected.patientCode}</p>
              </div>
              <button type="button" onClick={() => setDetail(null)}>
                ×
              </button>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <InfoBlock title="Profile" body={`${selected.email || '—'} · ${selected.phone || '—'}`} />
              <InfoBlock
                title="Demographics"
                body={`Age ${selected.age ?? '—'} · Sex ${selected.sex || '—'}`}
              />
            </div>
            <Section title="Treatment History">
              {((detail.treatments as Array<{ id: string; procedureName: string; performedAt: string }>) || [])
                .length === 0 ? (
                <p className="text-sm text-slate-500">No treatments recorded.</p>
              ) : (
                (detail.treatments as Array<{ id: string; procedureName: string; performedAt: string }>).map(
                  (t) => (
                    <div key={t.id} className="rounded-lg bg-violet-50 px-3 py-2 text-sm">
                      {t.procedureName} · {new Date(t.performedAt).toLocaleDateString()}
                    </div>
                  )
                )
              )}
            </Section>
            <Section title="Appointment History">
              {(
                (detail.appointments as Array<{
                  id: string;
                  scheduledAt: string;
                  status: string;
                  reason?: string;
                }>) || []
              ).map((a) => (
                <div key={a.id} className="rounded-lg bg-slate-50 px-3 py-2 text-sm">
                  {new Date(a.scheduledAt).toLocaleString()} · {a.status} · {a.reason || 'Visit'}
                </div>
              ))}
            </Section>
          </div>
        </div>
      )}

      {showAdd && (
        <AddPatientModal
          onClose={() => setShowAdd(false)}
          onSaved={async () => {
            setShowAdd(false);
            push('Patient created successfully.');
            await load();
          }}
        />
      )}

      {confirm && (
        <ConfirmationModal
          open
          title={confirm.title}
          message={confirm.message}
          danger={confirm.danger}
          onCancel={() => setConfirm(null)}
          onConfirm={async () => {
            await confirm.action();
            setConfirm(null);
          }}
        />
      )}
    </div>
  );
}

function InfoBlock({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-xl border border-violet-100 p-3">
      <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</div>
      <div className="mt-1 text-sm">{body}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mt-5">
      <h4 className="mb-2 font-semibold text-slate-800">{title}</h4>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function AddPatientModal({
  onClose,
  onSaved,
}: {
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    sex: 'F',
    dateOfBirth: '',
  });
  const { push } = useToast();

  async function submit() {
    try {
      await patientsApi.create(form);
      await onSaved();
    } catch (err: unknown) {
      push(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to create patient',
        'error'
      );
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <h3 className="font-display text-xl font-bold">Add New Patient</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {Object.entries(form).map(([key, value]) => (
            <label key={key} className="text-sm">
              <span className="mb-1 block capitalize text-slate-600">{key}</span>
              <input
                className="w-full rounded-xl border border-violet-200 px-3 py-2"
                value={value}
                type={key === 'dateOfBirth' ? 'date' : 'text'}
                onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border px-4 py-2 text-sm">
            Cancel
          </button>
          <button
            type="button"
            onClick={submit}
            className="rounded-xl bg-amethyst-700 px-4 py-2 text-sm font-semibold text-white"
          >
            Save Patient
          </button>
        </div>
      </div>
    </div>
  );
}
