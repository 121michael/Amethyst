import { useEffect, useMemo, useState } from 'react';
import { MoreHorizontal, Plus, Eye } from 'lucide-react';
import { usersApi } from '../../api/client';
import type { User } from '../../types';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '../../components/admin/States';
import ConfirmationModal from '../../components/admin/ConfirmationModal';
import { useToast } from '../../context/ToastContext';

type Tab = 'DENTAL_STAFF' | 'DENTIST' | 'PATIENT';

export default function ManageUsersPage() {
  const [tab, setTab] = useState<Tab>('DENTAL_STAFF');
  const [users, setUsers] = useState<User[]>([]);
  const [pending, setPending] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{
    open: boolean;
    title: string;
    message: string;
    danger?: boolean;
    action: () => Promise<void>;
  } | null>(null);
  const [showProvision, setShowProvision] = useState(false);
  const [detailUser, setDetailUser] = useState<User | null>(null);
  const [activity, setActivity] = useState<unknown[]>([]);
  const { push } = useToast();

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [usersRes, pendingRes] = await Promise.all([
        usersApi.list({ role: tab }),
        usersApi.pending(),
      ]);
      setUsers(usersRes.data);
      setPending(pendingRes.data);
    } catch {
      setError('Failed to load users from the database.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, [tab]);

  const tabs = useMemo(
    () => [
      { id: 'DENTAL_STAFF' as Tab, label: 'Clinic Staff' },
      { id: 'DENTIST' as Tab, label: 'Dentists' },
      { id: 'PATIENT' as Tab, label: 'Patients' },
    ],
    []
  );

  function askConfirm(
    title: string,
    message: string,
    action: () => Promise<void>,
    danger = false
  ) {
    setConfirm({ open: true, title, message, action, danger });
  }

  async function runAction(fn: () => Promise<unknown>, success: string) {
    try {
      await fn();
      push(success);
      setMenuFor(null);
      await load();
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Action failed';
      push(message, 'error');
    }
  }

  async function openActivity(id: string) {
    const { data } = await usersApi.get(id);
    setDetailUser(data);
    const act = await usersApi.activity(id);
    setActivity(act.data);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">Manage Users</h2>
            <p className="text-sm text-slate-500">Provision, verify, and govern clinic accounts</p>
          </div>
          <button
            type="button"
            onClick={() => setShowProvision(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amethyst-700 to-amethyst-500 px-4 py-2.5 text-sm font-semibold text-white shadow-md shadow-amethyst-500/20"
          >
            <Plus size={16} /> Provision Profile
          </button>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                tab === t.id
                  ? 'bg-amethyst-700 text-white'
                  : 'bg-violet-50 text-amethyst-800 hover:bg-violet-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-amber-100 bg-amber-50/60 p-5">
        <h3 className="font-display text-lg font-bold text-amber-900">
          Pending Registration Requests
        </h3>
        {pending.length === 0 ? (
          <p className="mt-2 text-sm text-amber-800/80">No pending registration requests.</p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-wide text-amber-800/70">
                <tr>
                  <th className="px-3 py-2">Full Name</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Contact</th>
                  <th className="px-3 py-2">Requested Role</th>
                  <th className="px-3 py-2">Registration Date</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((u) => (
                  <tr key={u.id} className="border-t border-amber-100/80">
                    <td className="px-3 py-3 font-medium">{u.firstName} {u.lastName}</td>
                    <td className="px-3 py-3">{u.email}</td>
                    <td className="px-3 py-3">{u.phone || '—'}</td>
                    <td className="px-3 py-3">{u.role.replace('_', ' ')}</td>
                    <td className="px-3 py-3">
                      {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={u.status} />
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                          onClick={() =>
                            askConfirm(
                              'Approve account?',
                              `Are you sure you want to approve ${u.firstName} ${u.lastName}?`,
                              async () => {
                                await runAction(
                                  () => usersApi.approve(u.id),
                                  'Account approved successfully.'
                                );
                              }
                            )
                          }
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white"
                          onClick={() =>
                            askConfirm(
                              'Reject account?',
                              `Are you sure you want to reject ${u.firstName} ${u.lastName}? They will be blocked from login.`,
                              async () => {
                                await runAction(
                                  () => usersApi.reject(u.id),
                                  'Account rejected.'
                                );
                              },
                              true
                            )
                          }
                        >
                          Reject
                        </button>
                        <button
                          type="button"
                          className="rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-amber-900"
                          onClick={() => openActivity(u.id)}
                        >
                          View Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
        <h3 className="font-display text-lg font-bold text-slate-900">
          {tab === 'DENTAL_STAFF' ? 'Staff Accounts' : tab === 'DENTIST' ? 'Dentist Accounts' : 'Patient Accounts'}
        </h3>

        {loading ? (
          <div className="mt-4">
            <LoadingState />
          </div>
        ) : error ? (
          <div className="mt-4">
            <ErrorState message={error} onRetry={load} />
          </div>
        ) : users.length === 0 ? (
          <div className="mt-4">
            <EmptyState title="No accounts in this role" />
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-violet-100 text-xs uppercase tracking-wide text-slate-450 text-slate-500">
                <tr>
                  <th className="px-3 py-3">Account Name</th>
                  <th className="px-3 py-3">System ID</th>
                  <th className="px-3 py-3">Operational Role</th>
                  <th className="px-3 py-3">Contact Endpoint</th>
                  <th className="px-3 py-3">Operational Status</th>
                  <th className="px-3 py-3">Lifecycle Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-violet-50 hover:bg-violet-50/40">
                    <td className="px-3 py-3 font-medium text-slate-900">
                      {u.firstName} {u.lastName}
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-slate-600">{u.systemId}</td>
                    <td className="px-3 py-3">{u.operationalRole || u.role}</td>
                    <td className="px-3 py-3">{u.email}</td>
                    <td className="px-3 py-3">
                      <StatusBadge status={u.status === 'ACTIVE' ? 'Operational' : u.status} />
                    </td>
                    <td className="relative px-3 py-3">
                      <button
                        type="button"
                        className="rounded-lg border border-violet-200 p-1.5 text-amethyst-700 hover:bg-violet-50"
                        onClick={() => setMenuFor(menuFor === u.id ? null : u.id)}
                      >
                        <MoreHorizontal size={16} />
                      </button>
                      {menuFor === u.id && (
                        <div className="absolute right-3 z-20 mt-1 w-48 rounded-xl border border-violet-100 bg-white py-1 shadow-xl">
                          {[
                            { label: 'View account', fn: () => openActivity(u.id) },
                            {
                              label: 'Verify account',
                              fn: () =>
                                runAction(() => usersApi.verify(u.id), 'Account verified.'),
                            },
                            {
                              label: 'Approve account',
                              fn: () =>
                                askConfirm('Approve?', 'Approve this account?', async () => {
                                  await runAction(
                                    () => usersApi.approve(u.id),
                                    'Account approved successfully.'
                                  );
                                }),
                            },
                            {
                              label: 'Suspend account',
                              fn: () =>
                                askConfirm('Suspend account?', 'Suspend this account?', async () => {
                                  await runAction(
                                    () => usersApi.suspend(u.id),
                                    'Account suspended.'
                                  );
                                }),
                            },
                            {
                              label: 'Archive account',
                              fn: () =>
                                askConfirm(
                                  'Archive account?',
                                  'Are you sure you want to archive this account?',
                                  async () => {
                                    await runAction(
                                      () => usersApi.archive(u.id),
                                      'User archived successfully.'
                                    );
                                  },
                                  true
                                ),
                            },
                            {
                              label: 'Restore account',
                              fn: () =>
                                runAction(() => usersApi.restore(u.id), 'Account restored.'),
                            },
                            {
                              label: 'Reset password',
                              fn: () =>
                                askConfirm(
                                  'Reset password?',
                                  'Reset password to TempPass123?',
                                  async () => {
                                    await runAction(
                                      () => usersApi.resetPassword(u.id, 'TempPass123'),
                                      'Password reset successfully.'
                                    );
                                  }
                                ),
                            },
                            {
                              label: 'Change role',
                              fn: async () => {
                                const role = window.prompt(
                                  'New role (ADMINISTRATOR, DENTIST, DENTAL_STAFF, PATIENT)',
                                  u.role
                                );
                                if (!role) return;
                                await runAction(
                                  () => usersApi.changeRole(u.id, role),
                                  'Role updated.'
                                );
                              },
                            },
                            {
                              label: 'View activity',
                              fn: () => openActivity(u.id),
                            },
                            {
                              label: 'Delete account',
                              fn: () =>
                                askConfirm(
                                  'Delete permanently?',
                                  'Are you sure you want to permanently delete this record?',
                                  async () => {
                                    await runAction(
                                      () => usersApi.remove(u.id),
                                      'Account deleted.'
                                    );
                                  },
                                  true
                                ),
                            },
                          ].map((item) => (
                            <button
                              key={item.label}
                              type="button"
                              className="block w-full px-3 py-2 text-left text-xs font-medium text-slate-700 hover:bg-violet-50"
                              onClick={() => item.fn()}
                            >
                              {item.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {confirm?.open && (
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

      {showProvision && (
        <ProvisionModal
          defaultRole={tab}
          onClose={() => setShowProvision(false)}
          onCreated={async () => {
            setShowProvision(false);
            push('Profile provisioned successfully.');
            await load();
          }}
        />
      )}

      {detailUser && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/40 p-4">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-xl font-bold">
                  {detailUser.firstName} {detailUser.lastName}
                </h3>
                <p className="text-sm text-slate-500">{detailUser.email}</p>
              </div>
              <button type="button" onClick={() => setDetailUser(null)} className="text-slate-400">
                ×
              </button>
            </div>
            <div className="mt-4 space-y-2 text-sm">
              <p>
                <span className="font-medium">System ID:</span> {detailUser.systemId}
              </p>
              <p>
                <span className="font-medium">Role:</span> {detailUser.role}
              </p>
              <p>
                <span className="font-medium">Status:</span> {detailUser.status}
              </p>
              <p>
                <span className="font-medium">Phone:</span> {detailUser.phone || '—'}
              </p>
            </div>
            <h4 className="mt-5 flex items-center gap-2 font-semibold text-slate-800">
              <Eye size={16} /> Account Activity
            </h4>
            <div className="mt-2 max-h-48 space-y-2 overflow-y-auto text-xs">
              {(activity as Array<{ id: string; action: string; createdAt: string; result: string }>).length ===
              0 ? (
                <p className="text-slate-500">No activity logged.</p>
              ) : (
                (activity as Array<{ id: string; action: string; createdAt: string; result: string }>).map(
                  (a) => (
                    <div key={a.id} className="rounded-lg bg-violet-50 px-3 py-2">
                      <div className="font-medium">{a.action}</div>
                      <div className="text-slate-500">
                        {new Date(a.createdAt).toLocaleString()} · {a.result}
                      </div>
                    </div>
                  )
                )
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ProvisionModal({
  defaultRole,
  onClose,
  onCreated,
}: {
  defaultRole: Tab;
  onClose: () => void;
  onCreated: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: 'TempPass123',
    role: defaultRole,
    operationalRole:
      defaultRole === 'DENTAL_STAFF'
        ? 'Senior Desk Administrator'
        : defaultRole === 'DENTIST'
          ? 'Clinic Dentist'
          : 'Patient',
  });
  const [saving, setSaving] = useState(false);
  const { push } = useToast();

  async function submit() {
    setSaving(true);
    try {
      await usersApi.create(form);
      await onCreated();
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to provision profile';
      push(message, 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <h3 className="font-display text-xl font-bold">Provision Profile</h3>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {(['firstName', 'lastName', 'email', 'phone', 'password', 'operationalRole'] as const).map(
            (key) => (
              <label key={key} className="text-sm">
                <span className="mb-1 block font-medium capitalize text-slate-700">
                  {key.replace(/([A-Z])/g, ' $1')}
                </span>
                <input
                  className="w-full rounded-xl border border-violet-200 px-3 py-2 outline-none ring-amethyst-400 focus:ring-2"
                  value={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                />
              </label>
            )
          )}
          <label className="text-sm sm:col-span-2">
            <span className="mb-1 block font-medium text-slate-700">Role</span>
            <select
              className="w-full rounded-xl border border-violet-200 px-3 py-2"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as Tab })}
            >
              <option value="DENTAL_STAFF">Clinic Staff</option>
              <option value="DENTIST">Dentist</option>
              <option value="PATIENT">Patient</option>
              <option value="ADMINISTRATOR">Administrator</option>
            </select>
          </label>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl border px-4 py-2 text-sm">
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={submit}
            className="rounded-xl bg-amethyst-700 px-4 py-2 text-sm font-semibold text-white"
          >
            {saving ? 'Saving...' : 'Create Account'}
          </button>
        </div>
      </div>
    </div>
  );
}
