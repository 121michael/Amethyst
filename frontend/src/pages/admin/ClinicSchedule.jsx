import { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { scheduleApi } from '../../api/services';
import { EmptyState, ErrorState, FormModal, LoadingState, StatusBadge, useConfirm } from '../../components/common/Feedback';
import { useToast } from '../../context/ToastContext';

const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function ClinicSchedule() {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [schedules, setSchedules] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [hours, setHours] = useState([]);
  const [personnel, setPersonnel] = useState({ dentists: [], staff: [] });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [hoursOpen, setHoursOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    userId: '', roleType: 'dentist', scheduleDate: date, startTime: '09:00', endTime: '17:00', status: 'available', notes: '',
  });
  const toast = useToast();
  const { confirm, modal } = useConfirm();

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [sched, hrs, people] = await Promise.all([
        scheduleApi.list({ date }),
        scheduleApi.hours(),
        scheduleApi.assignable(),
      ]);
      setSchedules(sched.data.schedules);
      setAppointments(sched.data.appointments);
      setHours(hrs.data.hours);
      setPersonnel(people.data);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load schedule');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [date]);

  const saveSchedule = async () => {
    setSaving(true);
    try {
      const res = await scheduleApi.create({ ...form, scheduleDate: form.scheduleDate || date });
      toast.success(res.data.message);
      setFormOpen(false);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Unable to save schedule');
    } finally {
      setSaving(false);
    }
  };

  const removeSchedule = async (id) => {
    const ok = await confirm({ title: 'Remove Schedule', message: 'Remove this schedule entry?', confirmLabel: 'Remove', danger: true });
    if (!ok) return;
    try {
      const res = await scheduleApi.remove(id);
      toast.success(res.data.message);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Remove failed');
    }
  };

  const saveHours = async () => {
    setSaving(true);
    try {
      const res = await scheduleApi.updateHours(hours);
      toast.success(res.data.message);
      setHoursOpen(false);
      setHours(res.data.hours);
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to update hours');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LoadingState />;
  if (error) return <ErrorState label={error} onRetry={load} />;

  return (
    <div>
      {modal}
      <div className="section-head">
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <label className="form-field" style={{ margin: 0 }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>Schedule Date</span>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </label>
        </div>
        <div className="btn-row">
          <button className="btn btn-secondary" onClick={() => setHoursOpen(true)}>Set Clinic Hours</button>
          <button className="btn btn-primary" onClick={() => { setForm({ ...form, scheduleDate: date, userId: personnel.dentists[0]?.id || '' }); setFormOpen(true); }}>
            <Plus size={16} /> Add Schedule
          </button>
        </div>
      </div>

      <div className="charts-grid" style={{ marginBottom: 16 }}>
        <section className="card">
          <h3 style={{ marginTop: 0 }}>Dentist & Staff Roster</h3>
          {schedules.length === 0 ? <EmptyState label="No schedules for this date." /> : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Type</th>
                    <th>Time</th>
                    <th>Status</th>
                    <th>Notes</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map((s) => (
                    <tr key={s.id}>
                      <td>{s.full_name}</td>
                      <td>{s.role_type}</td>
                      <td>{s.start_time} – {s.end_time}</td>
                      <td><StatusBadge status={s.status} /></td>
                      <td>{s.notes || '—'}</td>
                      <td>
                        <button className="btn btn-danger btn-sm" onClick={() => removeSchedule(s.id)}>Remove</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card">
          <h3 style={{ marginTop: 0 }}>Current Appointments</h3>
          {appointments.length === 0 ? <EmptyState label="No appointments scheduled." /> : (
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Patient</th>
                    <th>Time</th>
                    <th>Treatment</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map((a) => (
                    <tr key={a.id}>
                      <td>{a.patient_name}</td>
                      <td>{a.start_time}{a.end_time ? ` – ${a.end_time}` : ''}</td>
                      <td>{a.treatment_type || '—'}</td>
                      <td><StatusBadge status={a.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      <section className="card">
        <h3 style={{ marginTop: 0 }}>Clinic Operating Hours</h3>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Day</th>
                <th>Open</th>
                <th>Close</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {hours.map((h) => (
                <tr key={h.id}>
                  <td>{dayNames[h.day_of_week]}</td>
                  <td>{h.open_time}</td>
                  <td>{h.close_time}</td>
                  <td><StatusBadge status={h.is_closed ? 'blocked' : 'available'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <FormModal open={formOpen} title="Add Schedule" onClose={() => setFormOpen(false)} onSubmit={saveSchedule} loading={saving}>
        <div className="form-grid" style={{ marginTop: 12 }}>
          <div className="form-field">
            <label>Role Type</label>
            <select value={form.roleType} onChange={(e) => setForm({ ...form, roleType: e.target.value, userId: '' })}>
              <option value="dentist">Dentist</option>
              <option value="staff">Staff</option>
            </select>
          </div>
          <div className="form-field">
            <label>Assign</label>
            <select value={form.userId} onChange={(e) => setForm({ ...form, userId: e.target.value })} required>
              <option value="">Select person</option>
              {(form.roleType === 'dentist' ? personnel.dentists : personnel.staff).map((p) => (
                <option key={p.id} value={p.id}>{p.full_name}</option>
              ))}
            </select>
          </div>
          <div className="form-field"><label>Date</label><input type="date" value={form.scheduleDate} onChange={(e) => setForm({ ...form, scheduleDate: e.target.value })} /></div>
          <div className="form-field">
            <label>Status</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="available">Available</option>
              <option value="blocked">Blocked</option>
              <option value="booked">Booked</option>
            </select>
          </div>
          <div className="form-field"><label>Start</label><input type="time" value={form.startTime} onChange={(e) => setForm({ ...form, startTime: e.target.value })} /></div>
          <div className="form-field"><label>End</label><input type="time" value={form.endTime} onChange={(e) => setForm({ ...form, endTime: e.target.value })} /></div>
          <div className="form-field" style={{ gridColumn: '1 / -1' }}><label>Notes</label><input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
        </div>
      </FormModal>

      <FormModal open={hoursOpen} title="Set Clinic Hours" onClose={() => setHoursOpen(false)} onSubmit={saveHours} loading={saving}>
        <div style={{ display: 'grid', gap: 10, marginTop: 12 }}>
          {hours.map((h, idx) => (
            <div key={h.id} className="form-grid">
              <strong>{dayNames[h.day_of_week]}</strong>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  type="checkbox"
                  checked={!h.is_closed}
                  onChange={(e) => {
                    const next = [...hours];
                    next[idx] = { ...h, is_closed: e.target.checked ? 0 : 1 };
                    setHours(next);
                  }}
                />
                Open
              </label>
              <input type="time" value={h.open_time} onChange={(e) => {
                const next = [...hours];
                next[idx] = { ...h, open_time: e.target.value };
                setHours(next);
              }} />
              <input type="time" value={h.close_time} onChange={(e) => {
                const next = [...hours];
                next[idx] = { ...h, close_time: e.target.value };
                setHours(next);
              }} />
            </div>
          ))}
        </div>
      </FormModal>
    </div>
  );
}
