import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Plus, Search, X } from 'lucide-react';
import * as patientsApi from '../../api/patients';
import StatusBadge from '../../components/admin/StatusBadge';
import LoadingState from '../../components/admin/LoadingState';
import ErrorState from '../../components/admin/ErrorState';
import EmptyState from '../../components/admin/EmptyState';
import ConfirmationModal from '../../components/admin/ConfirmationModal';
import { useToast } from '../../components/admin/ToastNotification';

const EMPTY = {
  full_name: '',
  email: '',
  phone: '',
  date_of_birth: '',
  sex: '',
  address: '',
  last_treatment: '',
  allergies: '',
  medical_notes: '',
};

export default function PatientRecords() {
  const toast = useToast();
  const [patients, setPatients] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [editId, setEditId] = useState(null);
  const [detail, setDetail] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async (search = q) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await patientsApi.listPatients(search ? { q: search } : {});
      setPatients(data.patients || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load patients.');
    } finally {
      setLoading(false);
    }
  }, [q]);

  useEffect(() => {
    load('');
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const openCreate = () => {
    setEditId(null);
    setForm(EMPTY);
    setFormOpen(true);
  };

  const openEdit = (p) => {
    setEditId(p.id);
    setForm({
      full_name: p.full_name || '',
      email: p.email || '',
      phone: p.phone || '',
      date_of_birth: p.date_of_birth ? String(p.date_of_birth).slice(0, 10) : '',
      sex: p.sex || '',
      address: p.address || '',
      last_treatment: p.last_treatment || '',
      allergies: p.allergies || '',
      medical_notes: p.medical_notes || '',
    });
    setFormOpen(true);
  };

  const openView = async (id) => {
    try {
      const { data } = await patientsApi.getPatient(id);
      setDetail(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load patient.');
    }
  };

  const saveForm = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (editId) {
        const { data } = await patientsApi.updatePatient(editId, form);
        toast.success(data.message || 'Patient updated.');
      } else {
        const { data } = await patientsApi.createPatient(form);
        toast.success(data.message || 'Patient created.');
      }
      setFormOpen(false);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Save failed.');
    } finally {
      setBusy(false);
    }
  };

  const runConfirm = async () => {
    setBusy(true);
    try {
      const { data } = await confirm.action();
      toast.success(data.message || 'Done.');
      setConfirm(null);
      setDetail(null);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Action failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Patient Records</h2>
        <button type="button" className="btn btn-primary" onClick={openCreate}>
          <Plus size={16} />
          Add New Patient
        </button>
      </div>

      <div className="toolbar">
        <div style={{ display: 'flex', gap: 8, flex: 1, flexWrap: 'wrap' }}>
          <input
            className="search-input"
            placeholder="Search patients…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
          />
          <button type="button" className="btn btn-secondary" onClick={() => load()}>
            <Search size={16} />
            Search
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : patients.length === 0 ? (
        <EmptyState title="No patients found" message="Try adjusting your search or add a new patient." />
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Name</th>
                <th>Age</th>
                <th>Phone</th>
                <th>Last treatment</th>
                <th>Status</th>
                <th>Updated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {patients.map((p) => (
                <tr key={p.id}>
                  <td>{p.patient_code}</td>
                  <td><strong>{p.full_name}</strong></td>
                  <td>{p.age ?? '—'}</td>
                  <td>{p.phone || '—'}</td>
                  <td>{p.last_treatment || '—'}</td>
                  <td><StatusBadge status={p.record_status} /></td>
                  <td>{p.updated_at ? format(new Date(p.updated_at), 'MMM d, yyyy') : '—'}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-sm btn-ghost" onClick={() => openView(p.id)}>View</button>
                      <button type="button" className="btn btn-sm btn-secondary" onClick={() => openEdit(p)}>Edit</button>
                      {p.record_status === 'archived' ? (
                        <button
                          type="button"
                          className="btn btn-sm btn-success"
                          onClick={() =>
                            setConfirm({
                              title: 'Restore patient',
                              message: `Restore ${p.full_name}?`,
                              action: () => patientsApi.restorePatient(p.id),
                            })
                          }
                        >
                          Restore
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() =>
                            setConfirm({
                              title: 'Archive patient',
                              message: `Archive ${p.full_name}?`,
                              danger: true,
                              action: () => patientsApi.archivePatient(p.id),
                            })
                          }
                        >
                          Archive
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {formOpen && (
        <div className="modal-overlay">
          <div className="modal wide">
            <div className="modal-header">
              <h3>{editId ? 'Edit Patient' : 'Add New Patient'}</h3>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setFormOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveForm}>
              <div className="modal-body">
                <div className="form-grid">
                  {Object.entries({
                    full_name: 'Full name',
                    email: 'Email',
                    phone: 'Phone',
                    date_of_birth: 'Date of birth',
                    sex: 'Sex',
                    address: 'Address',
                    last_treatment: 'Last treatment',
                    allergies: 'Allergies',
                  }).map(([key, label]) => (
                    <div className="form-field" key={key}>
                      <label>{label}</label>
                      {key === 'sex' ? (
                        <select value={form.sex} onChange={(e) => setForm({ ...form, sex: e.target.value })}>
                          <option value="">Select</option>
                          <option value="female">Female</option>
                          <option value="male">Male</option>
                          <option value="other">Other</option>
                        </select>
                      ) : (
                        <input
                          type={key === 'date_of_birth' ? 'date' : key === 'email' ? 'email' : 'text'}
                          required={key === 'full_name'}
                          value={form[key]}
                          onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                        />
                      )}
                    </div>
                  ))}
                  <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                    <label>Medical notes</label>
                    <textarea value={form.medical_notes} onChange={(e) => setForm({ ...form, medical_notes: e.target.value })} />
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setFormOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detail && (
        <div className="modal-overlay">
          <div className="modal wide">
            <div className="modal-header">
              <h3>{detail.patient.full_name}</h3>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setDetail(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              <div className="detail-list">
                <div className="row"><span>Code</span><span>{detail.patient.patient_code}</span></div>
                <div className="row"><span>Email</span><span>{detail.patient.email || '—'}</span></div>
                <div className="row"><span>Phone</span><span>{detail.patient.phone || '—'}</span></div>
                <div className="row"><span>Age</span><span>{detail.patient.age ?? '—'}</span></div>
                <div className="row"><span>Status</span><span><StatusBadge status={detail.patient.record_status} /></span></div>
                <div className="row"><span>Allergies</span><span>{detail.patient.allergies || '—'}</span></div>
              </div>
              <h3 style={{ marginTop: '1.1rem', fontSize: '1rem' }}>Recent appointments</h3>
              {(detail.appointments || []).length === 0 ? (
                <p style={{ color: 'var(--muted)' }}>No appointments on file.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Date</th>
                        <th>Dentist</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.appointments.slice(0, 8).map((a) => (
                        <tr key={a.id}>
                          <td>{a.appointment_date}</td>
                          <td>{a.dentist_name || '—'}</td>
                          <td><StatusBadge status={a.status} /></td>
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
        loading={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={runConfirm}
      />
    </div>
  );
}
