import { useEffect, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { patientsApi } from '../../api/services';
import { EmptyState, ErrorState, FormModal, LoadingState, StatusBadge, useConfirm } from '../../components/common/Feedback';
import { useToast } from '../../context/ToastContext';

const blank = { fullName: '', email: '', phone: '', age: '', sex: '', address: '', lastTreatment: '' };

export default function PatientRecords() {
  const [patients, setPatients] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(blank);
  const [editId, setEditId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [saving, setSaving] = useState(false);
  const toast = useToast();
  const { confirm, modal } = useConfirm();

  const load = async (query = q) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await patientsApi.list({ q: query || undefined });
      setPatients(data.patients);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load patients');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const save = async () => {
    setSaving(true);
    try {
      const payload = { ...form, age: form.age ? Number(form.age) : null };
      const res = editId ? await patientsApi.update(editId, payload) : await patientsApi.create(payload);
      toast.success(res.data.message);
      setFormOpen(false);
      setEditId(null);
      setForm(blank);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (p) => {
    setEditId(p.id);
    setForm({
      fullName: p.fullName,
      email: p.email || '',
      phone: p.phone || '',
      age: p.age || '',
      sex: p.sex || '',
      address: p.address || '',
      lastTreatment: p.lastTreatment || '',
    });
    setFormOpen(true);
  };

  const view = async (id) => {
    try {
      const { data } = await patientsApi.get(id);
      setDetail(data);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Unable to load patient');
    }
  };

  const archive = async (id) => {
    const ok = await confirm({ title: 'Archive Patient', message: 'Are you sure you want to archive this patient record?', confirmLabel: 'Archive', danger: true });
    if (!ok) return;
    try {
      const res = await patientsApi.archive(id);
      toast.success(res.data.message);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Archive failed');
    }
  };

  const remove = async (id) => {
    const ok = await confirm({ title: 'Delete Record', message: 'Are you sure you want to permanently delete this record?', confirmLabel: 'Delete', danger: true });
    if (!ok) return;
    try {
      const res = await patientsApi.remove(id);
      toast.success(res.data.message);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Delete failed');
    }
  };

  return (
    <div className="card">
      {modal}
      <div className="section-head">
        <div>
          <h3>Patient Search Registry Array</h3>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <div className="search-field">
            <Search size={16} color="#6b6478" />
            <input
              placeholder="Search patient by name, ID, phone, or keyword"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && load()}
            />
          </div>
          <button className="btn btn-secondary" onClick={() => load()}>Search</button>
          <button className="btn btn-primary" onClick={() => { setEditId(null); setForm(blank); setFormOpen(true); }}>
            <Plus size={16} /> Add New Patient
          </button>
        </div>
      </div>

      {loading ? <LoadingState /> : error ? <ErrorState label={error} onRetry={load} /> : patients.length === 0 ? <EmptyState /> : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Patient ID</th>
                <th>Full Name</th>
                <th>Contact Number</th>
                <th>Age / Sex</th>
                <th>Last Treatment</th>
                <th>Record Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {patients.map((p) => (
                <tr key={p.id}>
                  <td>{p.patientCode}</td>
                  <td>{p.fullName}</td>
                  <td>{p.phone || '—'}</td>
                  <td>{p.age || '—'} / {p.sex || '—'}</td>
                  <td>{p.lastTreatment || '—'}</td>
                  <td><StatusBadge status={p.recordStatus} /></td>
                  <td>
                    <div className="action-menu">
                      <button className="btn btn-ghost btn-sm" onClick={() => view(p.id)}>View</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => openEdit(p)}>Edit</button>
                      <button className="btn btn-ghost btn-sm" onClick={() => archive(p.id)}>Archive</button>
                      <button className="btn btn-danger btn-sm" onClick={() => remove(p.id)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <FormModal open={formOpen} title={editId ? 'Edit Patient Information' : 'Add New Patient'} onClose={() => setFormOpen(false)} onSubmit={save} loading={saving}>
        <div className="form-grid" style={{ marginTop: 12 }}>
          <div className="form-field"><label>Full Name</label><input value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} required /></div>
          <div className="form-field"><label>Email</label><input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="form-field"><label>Phone</label><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div className="form-field"><label>Age</label><input type="number" value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} /></div>
          <div className="form-field">
            <label>Sex</label>
            <select value={form.sex} onChange={(e) => setForm({ ...form, sex: e.target.value })}>
              <option value="">Select</option>
              <option value="F">Female</option>
              <option value="M">Male</option>
            </select>
          </div>
          <div className="form-field"><label>Last Treatment</label><input value={form.lastTreatment} onChange={(e) => setForm({ ...form, lastTreatment: e.target.value })} /></div>
          <div className="form-field" style={{ gridColumn: '1 / -1' }}><label>Address</label><input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
        </div>
      </FormModal>

      {detail && (
        <div className="modal-backdrop" onClick={() => setDetail(null)}>
          <div className="modal" style={{ width: 'min(720px, 100%)' }} onClick={(e) => e.stopPropagation()}>
            <h3>{detail.patient.fullName}</h3>
            <p>{detail.patient.patientCode} · {detail.patient.phone} · {detail.patient.email}</p>
            <h4>Treatment History</h4>
            {detail.treatments?.length ? detail.treatments.map((t) => (
              <div key={t.id} style={{ fontSize: '0.9rem', marginBottom: 6 }}>{t.treatment_date}: {t.treatment_name} (₱{t.fee})</div>
            )) : <EmptyState label="No treatments." />}
            <h4>Appointment History</h4>
            {detail.appointments?.length ? detail.appointments.map((a) => (
              <div key={a.id} style={{ fontSize: '0.9rem', marginBottom: 6 }}>{a.appointment_date} {a.start_time} — {a.status} / {a.treatment_type}</div>
            )) : <EmptyState label="No appointments." />}
            <div className="modal-actions">
              <button className="btn btn-primary" onClick={() => setDetail(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
