import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
import { MoreVertical, Plus, X } from 'lucide-react';
import * as usersApi from '../../api/users';
import StatusBadge from '../../components/admin/StatusBadge';
import LoadingState from '../../components/admin/LoadingState';
import ErrorState from '../../components/admin/ErrorState';
import EmptyState from '../../components/admin/EmptyState';
import ConfirmationModal from '../../components/admin/ConfirmationModal';
import { useToast } from '../../components/admin/ToastNotification';

const TABS = [
  { key: 'staff', label: 'Clinic Staff', role: 'staff' },
  { key: 'dentist', label: 'Dentists', role: 'dentist' },
  { key: 'patient', label: 'Patients', role: 'patient' },
];

const EMPTY_FORM = {
  full_name: '',
  email: '',
  phone: '',
  role: 'staff',
  operational_role: '',
  specialization: '',
  license_number: '',
  password: 'Temp@12345',
};

export default function ManageUsers() {
  const toast = useToast();
  const [tab, setTab] = useState('staff');
  const [users, setUsers] = useState([]);
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [menuId, setMenuId] = useState(null);
  const [provisionOpen, setProvisionOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [detail, setDetail] = useState(null);
  const [editUser, setEditUser] = useState(null);
  const [roleForm, setRoleForm] = useState(null);
  const menuRef = useRef(null);

  const activeRole = TABS.find((t) => t.key === tab)?.role;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [usersRes, pendingRes] = await Promise.all([
        usersApi.listUsers({ role: activeRole }),
        usersApi.getPending(),
      ]);
      setUsers(usersRes.data.users || []);
      setPending(pendingRes.data.requests || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load users.');
    } finally {
      setLoading(false);
    }
  }, [activeRole]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onDoc = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuId(null);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const filteredPending = useMemo(
    () => pending.filter((p) => !activeRole || p.role === activeRole || tab === 'staff'),
    [pending, activeRole, tab]
  );

  const runAction = async (actionFn, successMsg) => {
    setSaving(true);
    try {
      const { data } = await actionFn();
      toast.success(data.message || successMsg);
      setConfirm(null);
      setMenuId(null);
      setDetail(null);
      setEditUser(null);
      setRoleForm(null);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed.');
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (id) => {
    try {
      const { data } = await usersApi.getUser(id);
      setDetail(data);
      setMenuId(null);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load profile.');
    }
  };

  const handleProvision = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await usersApi.createUser(form);
      toast.success(data.message || 'Profile provisioned.');
      setProvisionOpen(false);
      setForm({ ...EMPTY_FORM, role: activeRole });
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Provisioning failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    await runAction(
      () =>
        usersApi.updateUser(editUser.id, {
          full_name: editUser.full_name,
          email: editUser.email,
          phone: editUser.phone,
          operational_role: editUser.operational_role,
          specialization: editUser.specialization,
          license_number: editUser.license_number,
        }),
      'Account updated.'
    );
  };

  const handleRoleSave = async (e) => {
    e.preventDefault();
    await runAction(
      () => usersApi.changeRole(roleForm.id, { role: roleForm.role, operational_role: roleForm.operational_role }),
      'Role updated.'
    );
  };

  const actionsFor = (user) => [
    { label: 'View', run: () => openDetail(user.id) },
    { label: 'Edit', run: () => { setEditUser({ ...user }); setMenuId(null); } },
    { label: 'Verify', run: () => setConfirm({ title: 'Verify account', message: `Verify ${user.full_name}?`, danger: false, action: () => usersApi.verifyUser(user.id), ok: 'Account verified.' }) },
    { label: 'Approve', run: () => setConfirm({ title: 'Approve account', message: `Approve ${user.full_name}?`, action: () => usersApi.approveUser(user.id), ok: 'Account approved.' }) },
    { label: 'Reject', run: () => setConfirm({ title: 'Reject account', message: `Reject ${user.full_name}?`, danger: true, action: () => usersApi.rejectUser(user.id), ok: 'Account rejected.' }) },
    { label: 'Suspend', run: () => setConfirm({ title: 'Suspend account', message: `Suspend ${user.full_name}?`, danger: true, action: () => usersApi.suspendUser(user.id), ok: 'Account suspended.' }) },
    { label: 'Archive', run: () => setConfirm({ title: 'Archive user', message: `Archive ${user.full_name}?`, danger: true, action: () => usersApi.archiveUser(user.id), ok: 'User archived.' }) },
    { label: 'Restore', run: () => setConfirm({ title: 'Restore user', message: `Restore ${user.full_name}?`, action: () => usersApi.restoreUser(user.id), ok: 'User restored.' }) },
    {
      label: 'Reset password',
      run: () =>
        setConfirm({
          title: 'Reset password',
          message: `Reset password for ${user.full_name} to Temp@12345?`,
          action: () => usersApi.resetPassword(user.id),
          ok: 'Password reset.',
        }),
    },
    { label: 'Change role', run: () => { setRoleForm({ id: user.id, role: user.role, operational_role: user.operational_role || '' }); setMenuId(null); } },
    { label: 'Activity', run: () => openDetail(user.id) },
    {
      label: 'Delete',
      danger: true,
      run: () =>
        setConfirm({
          title: 'Delete permanently',
          message: `Permanently delete ${user.full_name}? This cannot be undone.`,
          danger: true,
          action: () => usersApi.deleteUser(user.id),
          ok: 'Account deleted.',
        }),
    },
  ];

  return (
    <div className="stack-gap">
      <div className="panel">
        <div className="panel-header">
          <h2>Directory</h2>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setForm({ ...EMPTY_FORM, role: activeRole });
              setProvisionOpen(true);
            }}
          >
            <Plus size={16} />
            Provision Profile
          </button>
        </div>

        <div className="tabs">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              className={`tab ${tab === t.key ? 'active' : ''}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingState />
        ) : error ? (
          <ErrorState message={error} onRetry={load} />
        ) : users.length === 0 ? (
          <EmptyState title="No profiles" message="No users found for this role." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>System ID</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>{u.system_id}</td>
                    <td>
                      <strong>{u.full_name}</strong>
                      {u.operational_role && (
                        <div style={{ color: 'var(--muted)', fontSize: '0.78rem' }}>{u.operational_role}</div>
                      )}
                    </td>
                    <td>{u.email}</td>
                    <td>{u.phone || '—'}</td>
                    <td>
                      <StatusBadge status={u.status} />
                    </td>
                    <td>{u.created_at ? format(new Date(u.created_at), 'MMM d, yyyy') : '—'}</td>
                    <td>
                      <div className="action-menu-wrap" ref={menuId === u.id ? menuRef : null}>
                        <button
                          type="button"
                          className="btn btn-ghost btn-icon"
                          onClick={() => setMenuId(menuId === u.id ? null : u.id)}
                          aria-label="Actions"
                        >
                          <MoreVertical size={16} />
                        </button>
                        {menuId === u.id && (
                          <div className="action-menu">
                            {actionsFor(u).map((a) => (
                              <button
                                key={a.label}
                                type="button"
                                className={a.danger ? 'danger' : ''}
                                onClick={() => {
                                  setMenuId(null);
                                  a.run();
                                }}
                              >
                                {a.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Pending Registrations</h2>
        </div>
        {filteredPending.length === 0 ? (
          <EmptyState title="No pending requests" message="All registration requests have been reviewed." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Requested</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredPending.map((p) => (
                  <tr key={p.id}>
                    <td>{p.full_name}</td>
                    <td>{p.email}</td>
                    <td>
                      <StatusBadge status="pending" label={p.role} />
                    </td>
                    <td>{p.created_at ? format(new Date(p.created_at), 'MMM d, yyyy') : '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-sm btn-ghost" onClick={() => openDetail(p.id)}>
                          View
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-success"
                          onClick={() =>
                            setConfirm({
                              title: 'Approve registration',
                              message: `Approve ${p.full_name}?`,
                              action: () => usersApi.approveUser(p.id),
                              ok: 'Registration approved.',
                            })
                          }
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() =>
                            setConfirm({
                              title: 'Reject registration',
                              message: `Reject ${p.full_name}?`,
                              danger: true,
                              action: () => usersApi.rejectUser(p.id),
                              ok: 'Registration rejected.',
                            })
                          }
                        >
                          Reject
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {provisionOpen && (
        <div className="modal-overlay">
          <div className="modal wide">
            <div className="modal-header">
              <h3>Provision Profile</h3>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setProvisionOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleProvision}>
              <div className="modal-body">
                <div className="form-grid">
                  <div className="form-field">
                    <label>Full name</label>
                    <input required value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Email</label>
                    <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Phone</label>
                    <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Role</label>
                    <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                      <option value="staff">Staff</option>
                      <option value="dentist">Dentist</option>
                      <option value="patient">Patient</option>
                      <option value="administrator">Administrator</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Operational role</label>
                    <input value={form.operational_role} onChange={(e) => setForm({ ...form, operational_role: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Specialization</label>
                    <input value={form.specialization} onChange={(e) => setForm({ ...form, specialization: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>License number</label>
                    <input value={form.license_number} onChange={(e) => setForm({ ...form, license_number: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Temporary password</label>
                    <input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setProvisionOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Provisioning…' : 'Provision'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editUser && (
        <div className="modal-overlay">
          <div className="modal wide">
            <div className="modal-header">
              <h3>Edit Account</h3>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setEditUser(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleEditSave}>
              <div className="modal-body">
                <div className="form-grid">
                  <div className="form-field">
                    <label>Full name</label>
                    <input required value={editUser.full_name || ''} onChange={(e) => setEditUser({ ...editUser, full_name: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Email</label>
                    <input required type="email" value={editUser.email || ''} onChange={(e) => setEditUser({ ...editUser, email: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Phone</label>
                    <input value={editUser.phone || ''} onChange={(e) => setEditUser({ ...editUser, phone: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Operational role</label>
                    <input value={editUser.operational_role || ''} onChange={(e) => setEditUser({ ...editUser, operational_role: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Specialization</label>
                    <input value={editUser.specialization || ''} onChange={(e) => setEditUser({ ...editUser, specialization: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>License</label>
                    <input value={editUser.license_number || ''} onChange={(e) => setEditUser({ ...editUser, license_number: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setEditUser(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  Save changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {roleForm && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>Change Role</h3>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setRoleForm(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleRoleSave}>
              <div className="modal-body">
                <div className="form-grid">
                  <div className="form-field">
                    <label>Role</label>
                    <select value={roleForm.role} onChange={(e) => setRoleForm({ ...roleForm, role: e.target.value })}>
                      <option value="staff">Staff</option>
                      <option value="dentist">Dentist</option>
                      <option value="patient">Patient</option>
                      <option value="administrator">Administrator</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Operational role</label>
                    <input value={roleForm.operational_role} onChange={(e) => setRoleForm({ ...roleForm, operational_role: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setRoleForm(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  Update role
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detail && (
        <div className="modal-overlay">
          <div className="modal wide">
            <div className="modal-header">
              <h3>{detail.user.full_name}</h3>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setDetail(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="detail-list">
                <div className="row"><span>System ID</span><span>{detail.user.system_id}</span></div>
                <div className="row"><span>Email</span><span>{detail.user.email}</span></div>
                <div className="row"><span>Phone</span><span>{detail.user.phone || '—'}</span></div>
                <div className="row"><span>Role</span><span>{detail.user.role}</span></div>
                <div className="row"><span>Status</span><span><StatusBadge status={detail.user.status} /></span></div>
                <div className="row"><span>Last login</span><span>{detail.user.last_login_at ? format(new Date(detail.user.last_login_at), 'PPp') : '—'}</span></div>
              </div>
              <h3 style={{ marginTop: '1.25rem', fontSize: '1rem' }}>Recent activity</h3>
              {(detail.activity || []).length === 0 ? (
                <EmptyState title="No activity" message="No audit events for this account." />
              ) : (
                <div className="table-wrap" style={{ marginTop: 8 }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Action</th>
                        <th>Target</th>
                        <th>Result</th>
                        <th>When</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.activity.map((a) => (
                        <tr key={a.id}>
                          <td>{a.action}</td>
                          <td>{a.target}</td>
                          <td><StatusBadge status={a.result} /></td>
                          <td>{format(new Date(a.created_at), 'MMM d, HH:mm')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmationModal
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        danger={confirm?.danger}
        loading={saving}
        onCancel={() => setConfirm(null)}
        onConfirm={() => runAction(confirm.action, confirm.ok)}
      />
    </div>
  );
}
