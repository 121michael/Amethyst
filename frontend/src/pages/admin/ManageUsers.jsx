import { useEffect, useState } from 'react';
import { Plus, Eye, Pencil, Ban, Archive, Trash2, KeyRound, ShieldCheck } from 'lucide-react';
import { usersApi } from '../../api/services';
import { EmptyState, ErrorState, FormModal, LoadingState, StatusBadge, useConfirm } from '../../components/common/Feedback';
import { useToast } from '../../context/ToastContext';

const TABS = [
  { id: 'staff', label: 'Clinic Staff', role: 'staff' },
  { id: 'dentists', label: 'Dentists', role: 'dentist' },
  { id: 'patients', label: 'Patients', role: 'patient' },
];

const emptyForm = {
  fullName: '', email: '', phone: '', password: 'Temp@12345', role: 'staff',
  operationalRole: 'Chief Clinic Coordinator', specialization: 'General Dentistry', department: 'Operations',
};

export default function ManageUsers() {
  const [tab, setTab] = useState('staff');
  const [users, setUsers] = useState([]);
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [viewUser, setViewUser] = useState(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const { confirm, modal } = useConfirm();

  const activeRole = TABS.find((t) => t.id === tab)?.role;

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [listRes, pendingRes] = await Promise.all([
        usersApi.list({ role: activeRole }),
        usersApi.pending(),
      ]);
      setUsers(listRes.data.users);
      setPending(pendingRes.data.requests);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [tab]);

  const runAction = async (message, action) => {
    const ok = await confirm({ title: 'Confirm Action', message, confirmLabel: 'Proceed', danger: message.toLowerCase().includes('delete') || message.toLowerCase().includes('reject') });
    if (!ok) return;
    try {
      const res = await action();
      toast.success(res.data?.message || 'Action completed successfully.');
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Action failed');
    }
  };

  const openProvision = () => {
    setEditUser(null);
    setForm({ ...emptyForm, role: activeRole, operationalRole: activeRole === 'dentist' ? 'General Dentist' : activeRole === 'patient' ? 'Patient' : 'Chief Clinic Coordinator' });
    setFormOpen(true);
  };

  const openEdit = (u) => {
    setEditUser(u);
    setForm({
      fullName: u.fullName,
      email: u.email,
      phone: u.phone || '',
      password: '',
      role: u.role,
      operationalRole: u.operationalRole || '',
      specialization: '',
      department: '',
    });
    setFormOpen(true);
  };

  const saveUser = async () => {
    setSaving(true);
    try {
      if (editUser) {
        const res = await usersApi.update(editUser.id, {
          fullName: form.fullName,
          email: form.email,
          phone: form.phone,
          operationalRole: form.operationalRole,
          role: form.role,
        });
        toast.success(res.data.message);
      } else {
        const res = await usersApi.create(form);
        toast.success(res.data.message);
      }
      setFormOpen(false);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const viewDetails = async (id) => {
    try {
      const { data } = await usersApi.get(id);
      setViewUser(data);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Unable to load account');
    }
  };

  return (
    <div>
      {modal}
      <div className="tabs">
        {TABS.map((t) => (
          <button key={t.id} className={`tab ${tab === t.id ? 'active' : ''}`} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      <section className="card" style={{ marginBottom: 18 }}>
        <div className="section-head">
          <h3>Pending Registration Requests</h3>
        </div>
        {pending.length === 0 ? <EmptyState label="No pending registration requests." /> : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Full Name</th>
                  <th>Email</th>
                  <th>Contact Number</th>
                  <th>Requested Role</th>
                  <th>Registration Date</th>
                  <th>Verification Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {pending.map((u) => (
                  <tr key={u.id}>
                    <td>{u.fullName}</td>
                    <td>{u.email}</td>
                    <td>{u.phone || '—'}</td>
                    <td>{u.role}</td>
                    <td>{new Date(u.createdAt).toLocaleDateString()}</td>
                    <td><StatusBadge status="Pending" /></td>
                    <td>
                      <div className="action-menu">
                        <button className="btn btn-primary btn-sm" onClick={() => runAction('Are you sure you want to approve this account?', () => usersApi.approve(u.id))}>Approve</button>
                        <button className="btn btn-danger btn-sm" onClick={() => runAction('Are you sure you want to reject this account?', () => usersApi.reject(u.id))}>Reject</button>
                        <button className="btn btn-ghost btn-sm" onClick={() => viewDetails(u.id)}>View Details</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card">
        <div className="section-head">
          <h3>{tab === 'staff' ? 'Staff Accounts' : tab === 'dentists' ? 'Dentist Accounts' : 'Patient Accounts'}</h3>
          <button className="btn btn-primary" onClick={openProvision}><Plus size={16} /> Provision Profile</button>
        </div>

        {loading ? <LoadingState /> : error ? <ErrorState label={error} onRetry={load} /> : users.length === 0 ? <EmptyState /> : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Account Name</th>
                  <th>System ID</th>
                  <th>Operational Role</th>
                  <th>Contact Endpoint</th>
                  <th>Operational Status</th>
                  <th>Lifecycle Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id}>
                    <td>{u.fullName}</td>
                    <td>{u.systemId}</td>
                    <td>{u.operationalRole || u.role}</td>
                    <td>{u.email}<div style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{u.phone}</div></td>
                    <td><StatusBadge status={u.status === 'operational' ? 'Operational' : u.status} /></td>
                    <td>
                      <div className="action-menu">
                        <button title="View" className="btn btn-ghost btn-sm" onClick={() => viewDetails(u.id)}><Eye size={14} /></button>
                        <button title="Edit" className="btn btn-ghost btn-sm" onClick={() => openEdit(u)}><Pencil size={14} /></button>
                        <button title="Verify" className="btn btn-ghost btn-sm" onClick={() => runAction('Verify this account?', () => usersApi.verify(u.id))}><ShieldCheck size={14} /></button>
                        <button title="Suspend" className="btn btn-ghost btn-sm" onClick={() => runAction('Suspend this account?', () => usersApi.suspend(u.id))}><Ban size={14} /></button>
                        <button title="Archive" className="btn btn-ghost btn-sm" onClick={() => runAction('Are you sure you want to archive this account?', () => usersApi.archive(u.id))}><Archive size={14} /></button>
                        <button title="Reset Password" className="btn btn-ghost btn-sm" onClick={() => runAction('Reset password for this account?', () => usersApi.resetPassword(u.id))}><KeyRound size={14} /></button>
                        <button title="Delete" className="btn btn-ghost btn-sm" onClick={() => runAction('Are you sure you want to permanently delete this account?', () => usersApi.remove(u.id))}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <FormModal open={formOpen} title={editUser ? 'Edit Account' : 'Provision Profile'} onClose={() => setFormOpen(false)} onSubmit={saveUser} loading={saving} submitLabel={editUser ? 'Save Changes' : 'Provision'}>
        <div className="form-grid" style={{ marginTop: 12 }}>
          <div className="form-field"><label>Full Name</label><input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required /></div>
          <div className="form-field"><label>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
          <div className="form-field"><label>Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div className="form-field"><label>Operational Role</label><input value={form.operationalRole} onChange={(e) => setForm({ ...form, operationalRole: e.target.value })} /></div>
          {!editUser && (
            <>
              <div className="form-field">
                <label>Role</label>
                <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
                  <option value="staff">Dental Staff</option>
                  <option value="dentist">Dentist</option>
                  <option value="patient">Patient</option>
                  <option value="administrator">Administrator</option>
                </select>
              </div>
              <div className="form-field"><label>Temporary Password</label><input value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required /></div>
            </>
          )}
        </div>
      </FormModal>

      {viewUser && (
        <FormModal open title="Account Details" onClose={() => setViewUser(null)} onSubmit={() => setViewUser(null)} submitLabel="Close">
          <div style={{ marginTop: 12, display: 'grid', gap: 8 }}>
            <div><strong>Name:</strong> {viewUser.user.fullName}</div>
            <div><strong>Email:</strong> {viewUser.user.email}</div>
            <div><strong>Role:</strong> {viewUser.user.role}</div>
            <div><strong>Status:</strong> {viewUser.user.status}</div>
            <div><strong>System ID:</strong> {viewUser.user.systemId}</div>
            <h4 style={{ marginBottom: 0 }}>Recent Activity</h4>
            {viewUser.activity?.length ? viewUser.activity.slice(0, 8).map((a) => (
              <div key={a.id} style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                {a.timestamp} — {a.action} ({a.result})
              </div>
            )) : <EmptyState label="No activity recorded." />}
          </div>
        </FormModal>
      )}
    </div>
  );
}
