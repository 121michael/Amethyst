import { useCallback, useEffect, useState } from 'react';
import { format } from 'date-fns';
import { Plus, X } from 'lucide-react';
import * as scheduleApi from '../../api/schedule';
import { listUsers } from '../../api/users';
import StatusBadge from '../../components/admin/StatusBadge';
import LoadingState from '../../components/admin/LoadingState';
import ErrorState from '../../components/admin/ErrorState';
import EmptyState from '../../components/admin/EmptyState';
import ConfirmationModal from '../../components/admin/ConfirmationModal';
import { useToast } from '../../components/admin/ToastNotification';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const EMPTY_SCHEDULE = {
  user_id: '',
  schedule_type: 'dentist',
  day_of_week: '',
  specific_date: '',
  start_time: '09:00',
  end_time: '17:00',
  is_blocked: false,
  block_reason: '',
  notes: '',
};

const DEFAULT_HOURS = {
  monday: { open: '09:00', close: '18:00', closed: false },
  tuesday: { open: '09:00', close: '18:00', closed: false },
  wednesday: { open: '09:00', close: '18:00', closed: false },
  thursday: { open: '09:00', close: '18:00', closed: false },
  friday: { open: '09:00', close: '18:00', closed: false },
  saturday: { open: '09:00', close: '13:00', closed: false },
  sunday: { open: '09:00', close: '13:00', closed: true },
};

export default function ClinicSchedule() {
  const toast = useToast();
  const [data, setData] = useState(null);
  const [dentists, setDentists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_SCHEDULE);
  const [editId, setEditId] = useState(null);
  const [hours, setHours] = useState(DEFAULT_HOURS);
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [schedRes, dentistsRes] = await Promise.all([
        scheduleApi.getScheduleData(),
        listUsers({ role: 'dentist', status: 'active' }),
      ]);
      setData(schedRes.data);
      const oh = schedRes.data.operatingHours;
      setHours(oh && typeof oh === 'object' && Object.keys(oh).length ? oh : DEFAULT_HOURS);
      setDentists(dentistsRes.data.users || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load schedule.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditId(null);
    setForm(EMPTY_SCHEDULE);
    setFormOpen(true);
  };

  const openEdit = (s) => {
    setEditId(s.id);
    setForm({
      user_id: s.user_id || '',
      schedule_type: s.schedule_type || 'dentist',
      day_of_week: s.day_of_week ?? '',
      specific_date: s.specific_date ? String(s.specific_date).slice(0, 10) : '',
      start_time: String(s.start_time || '09:00').slice(0, 5),
      end_time: String(s.end_time || '17:00').slice(0, 5),
      is_blocked: !!s.is_blocked,
      block_reason: s.block_reason || '',
      notes: s.notes || '',
    });
    setFormOpen(true);
  };

  const saveSchedule = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const payload = {
        ...form,
        user_id: form.user_id || null,
        day_of_week: form.day_of_week === '' ? null : Number(form.day_of_week),
        specific_date: form.specific_date || null,
      };
      if (editId) {
        const { data: res } = await scheduleApi.updateSchedule(editId, payload);
        toast.success(res.message || 'Schedule updated.');
      } else {
        const { data: res } = await scheduleApi.createSchedule(payload);
        toast.success(res.message || 'Schedule added.');
      }
      setFormOpen(false);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to save schedule.');
    } finally {
      setBusy(false);
    }
  };

  const saveHours = async () => {
    setBusy(true);
    try {
      const { data: res } = await scheduleApi.updateOperatingHours(hours);
      toast.success(res.message || 'Operating hours updated.');
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update hours.');
    } finally {
      setBusy(false);
    }
  };

  const runDelete = async () => {
    setBusy(true);
    try {
      const { data: res } = await scheduleApi.deleteSchedule(confirm.id);
      toast.success(res.message || 'Schedule removed.');
      setConfirm(null);
      await load();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to remove schedule.');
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
          <h2>Schedules</h2>
          <button type="button" className="btn btn-primary" onClick={openCreate}>
            <Plus size={16} />
            Add Schedule
          </button>
        </div>
        {(data?.schedules || []).length === 0 ? (
          <EmptyState title="No schedules" message="Add dentist availability or blocked time blocks." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Type</th>
                  <th>Day / Date</th>
                  <th>Time</th>
                  <th>Blocked</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.schedules.map((s) => (
                  <tr key={s.id}>
                    <td>{s.full_name || 'Clinic-wide'}</td>
                    <td style={{ textTransform: 'capitalize' }}>{s.schedule_type}</td>
                    <td>
                      {s.specific_date
                        ? format(new Date(s.specific_date), 'MMM d, yyyy')
                        : s.day_of_week != null
                          ? DAYS[s.day_of_week]
                          : '—'}
                    </td>
                    <td>
                      {String(s.start_time).slice(0, 5)} – {String(s.end_time).slice(0, 5)}
                    </td>
                    <td>
                      {s.is_blocked ? <StatusBadge status="blocked" label={s.block_reason || 'Blocked'} /> : <StatusBadge status="active" label="Open" />}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button type="button" className="btn btn-sm btn-ghost" onClick={() => openEdit(s)}>Edit</button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => setConfirm({ id: s.id, title: 'Remove schedule', message: 'Remove this schedule entry?' })}
                        >
                          Remove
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

      <div className="panel">
        <div className="panel-header">
          <h2>Operating Hours — {data?.clinicName || 'Clinic'}</h2>
          <button type="button" className="btn btn-primary" onClick={saveHours} disabled={busy}>
            Save Hours
          </button>
        </div>
        <div className="hours-grid">
          {Object.keys(DEFAULT_HOURS).map((day) => {
            const row = hours[day] || DEFAULT_HOURS[day];
            return (
              <div className="hours-row" key={day}>
                <strong style={{ textTransform: 'capitalize' }}>{day}</strong>
                <input
                  type="time"
                  value={row.open || '09:00'}
                  disabled={row.closed}
                  onChange={(e) => setHours({ ...hours, [day]: { ...row, open: e.target.value } })}
                />
                <input
                  type="time"
                  value={row.close || '18:00'}
                  disabled={row.closed}
                  onChange={(e) => setHours({ ...hours, [day]: { ...row, close: e.target.value } })}
                />
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85rem' }}>
                  <input
                    type="checkbox"
                    checked={!!row.closed}
                    onChange={(e) => setHours({ ...hours, [day]: { ...row, closed: e.target.checked } })}
                  />
                  Closed
                </label>
              </div>
            );
          })}
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2>Upcoming Appointments</h2>
        </div>
        {(data?.appointments || []).length === 0 ? (
          <EmptyState title="No appointments" message="No upcoming appointments found." />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Patient</th>
                  <th>Dentist</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.appointments.map((a) => (
                  <tr key={a.id}>
                    <td>{a.appointment_date}</td>
                    <td>{String(a.start_time).slice(0, 5)}</td>
                    <td>{a.patient_name || '—'}</td>
                    <td>{a.dentist_name || '—'}</td>
                    <td><StatusBadge status={a.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {formOpen && (
        <div className="modal-overlay">
          <div className="modal wide">
            <div className="modal-header">
              <h3>{editId ? 'Edit Schedule' : 'Add Schedule'}</h3>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setFormOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveSchedule}>
              <div className="modal-body">
                <div className="form-grid">
                  <div className="form-field">
                    <label>Dentist / Staff</label>
                    <select value={form.user_id} onChange={(e) => setForm({ ...form, user_id: e.target.value })}>
                      <option value="">Clinic-wide</option>
                      {dentists.map((d) => (
                        <option key={d.id} value={d.id}>{d.full_name}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Schedule type</label>
                    <select value={form.schedule_type} onChange={(e) => setForm({ ...form, schedule_type: e.target.value })}>
                      <option value="dentist">Dentist</option>
                      <option value="staff">Staff</option>
                      <option value="clinic">Clinic</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Day of week</label>
                    <select value={form.day_of_week} onChange={(e) => setForm({ ...form, day_of_week: e.target.value })}>
                      <option value="">None</option>
                      {DAYS.map((d, i) => (
                        <option key={d} value={i}>{d}</option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>Specific date</label>
                    <input type="date" value={form.specific_date} onChange={(e) => setForm({ ...form, specific_date: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Start time</label>
                    <input required type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>End time</label>
                    <input required type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Block reason</label>
                    <input value={form.block_reason} onChange={(e) => setForm({ ...form, block_reason: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>Notes</label>
                    <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
                  </div>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
                  <input
                    type="checkbox"
                    checked={form.is_blocked}
                    onChange={(e) => setForm({ ...form, is_blocked: e.target.checked })}
                  />
                  Mark as blocked time
                </label>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-ghost" onClick={() => setFormOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmationModal
        open={!!confirm}
        title={confirm?.title}
        message={confirm?.message}
        danger
        loading={busy}
        confirmLabel="Remove"
        onCancel={() => setConfirm(null)}
        onConfirm={runDelete}
      />
    </div>
  );
}
