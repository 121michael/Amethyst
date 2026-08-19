import { useEffect, useState } from 'react';
import { scheduleApi } from '../../api/client';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '../../components/admin/States';
import ConfirmationModal from '../../components/admin/ConfirmationModal';
import { useToast } from '../../context/ToastContext';

interface ScheduleRow {
  id: string;
  title: string;
  scheduleType: string;
  dayOfWeek?: number | null;
  startTime: string;
  endTime: string;
  isAvailable: boolean;
  specificDate?: string | null;
  notes?: string | null;
  dentist?: { user: { firstName: string; lastName: string } } | null;
  staff?: { user: { firstName: string; lastName: string } } | null;
}

interface AppointmentRow {
  id: string;
  scheduledAt: string;
  status: string;
  reason?: string;
  patient: { firstName: string; lastName: string };
  dentist?: { user: { firstName: string; lastName: string } } | null;
}

const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export default function SchedulePage() {
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [appointments, setAppointments] = useState<AppointmentRow[]>([]);
  const [clinicHours, setClinicHours] = useState({
    openTime: '08:00',
    closeTime: '18:00',
    daysOpen: '1,2,3,4,5,6',
  });
  const [dentists, setDentists] = useState<Array<{ id: string; user: { firstName: string; lastName: string } }>>([]);
  const [staff, setStaff] = useState<Array<{ id: string; user: { firstName: string; lastName: string } }>>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const { push } = useToast();

  async function load() {
    setLoading(true);
    setError('');
    try {
      const { data } = await scheduleApi.get();
      setSchedules(data.schedules);
      setAppointments(data.appointments);
      setClinicHours(data.clinicHours);
      setDentists(data.dentists);
      setStaff(data.staff);
    } catch {
      setError('Failed to load clinic schedule.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function saveHours() {
    try {
      await scheduleApi.updateClinicHours(clinicHours);
      push('Clinic hours updated.');
      await load();
    } catch {
      push('Failed to update clinic hours.', 'error');
    }
  }

  if (loading) return <LoadingState label="Loading schedule matrix..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold">Clinic Schedule & Roster</h2>
            <p className="text-sm text-slate-500">
              Manage dentist/staff schedules, clinic hours, and availability
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="rounded-xl bg-gradient-to-r from-amethyst-700 to-amethyst-500 px-4 py-2.5 text-sm font-semibold text-white"
          >
            + Add Schedule
          </button>
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm lg:col-span-1">
          <h3 className="font-display text-lg font-bold">Clinic Operating Hours</h3>
          <div className="mt-4 space-y-3">
            <label className="block text-sm">
              <span className="text-slate-600">Open</span>
              <input
                type="time"
                value={clinicHours.openTime}
                onChange={(e) => setClinicHours({ ...clinicHours, openTime: e.target.value })}
                className="mt-1 w-full rounded-xl border border-violet-200 px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              <span className="text-slate-600">Close</span>
              <input
                type="time"
                value={clinicHours.closeTime}
                onChange={(e) => setClinicHours({ ...clinicHours, closeTime: e.target.value })}
                className="mt-1 w-full rounded-xl border border-violet-200 px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              <span className="text-slate-600">Days Open (0=Sun…6=Sat)</span>
              <input
                value={clinicHours.daysOpen}
                onChange={(e) => setClinicHours({ ...clinicHours, daysOpen: e.target.value })}
                className="mt-1 w-full rounded-xl border border-violet-200 px-3 py-2"
              />
            </label>
            <button
              type="button"
              onClick={saveHours}
              className="w-full rounded-xl bg-amethyst-700 py-2.5 text-sm font-semibold text-white"
            >
              Set Clinic Hours
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm lg:col-span-2">
          <h3 className="font-display text-lg font-bold">Schedule Matrix</h3>
          {schedules.length === 0 ? (
            <div className="mt-4">
              <EmptyState title="No schedules configured" />
            </div>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Assignee</th>
                    <th className="px-3 py-2">Day / Date</th>
                    <th className="px-3 py-2">Time</th>
                    <th className="px-3 py-2">Availability</th>
                    <th className="px-3 py-2">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {schedules.map((s) => (
                    <tr key={s.id} className="border-t border-violet-50">
                      <td className="px-3 py-3 font-medium">{s.title}</td>
                      <td className="px-3 py-3">{s.scheduleType}</td>
                      <td className="px-3 py-3">
                        {s.dentist
                          ? `Dr. ${s.dentist.user.firstName} ${s.dentist.user.lastName}`
                          : s.staff
                            ? `${s.staff.user.firstName} ${s.staff.user.lastName}`
                            : 'Clinic'}
                      </td>
                      <td className="px-3 py-3">
                        {s.specificDate
                          ? new Date(s.specificDate).toLocaleDateString()
                          : s.dayOfWeek != null
                            ? dayNames[s.dayOfWeek]
                            : '—'}
                      </td>
                      <td className="px-3 py-3">
                        {s.startTime} – {s.endTime}
                      </td>
                      <td className="px-3 py-3">
                        <StatusBadge status={s.isAvailable ? 'Available' : 'Blocked'} />
                      </td>
                      <td className="px-3 py-3">
                        <button
                          type="button"
                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white"
                          onClick={() => setDeleteId(s.id)}
                        >
                          Remove
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
        <h3 className="font-display text-lg font-bold">Current Appointments</h3>
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2">Patient</th>
                <th className="px-3 py-2">Dentist</th>
                <th className="px-3 py-2">When</th>
                <th className="px-3 py-2">Reason</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {appointments.map((a) => (
                <tr key={a.id} className="border-t border-violet-50">
                  <td className="px-3 py-3">
                    {a.patient.firstName} {a.patient.lastName}
                  </td>
                  <td className="px-3 py-3">
                    {a.dentist
                      ? `Dr. ${a.dentist.user.firstName} ${a.dentist.user.lastName}`
                      : '—'}
                  </td>
                  <td className="px-3 py-3">{new Date(a.scheduledAt).toLocaleString()}</td>
                  <td className="px-3 py-3">{a.reason || '—'}</td>
                  <td className="px-3 py-3">
                    <StatusBadge status={a.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {showAdd && (
        <AddScheduleModal
          dentists={dentists}
          staff={staff}
          onClose={() => setShowAdd(false)}
          onSaved={async () => {
            setShowAdd(false);
            push('Schedule added.');
            await load();
          }}
        />
      )}

      <ConfirmationModal
        open={!!deleteId}
        title="Remove schedule?"
        message="Are you sure you want to remove this schedule entry?"
        danger
        onCancel={() => setDeleteId(null)}
        onConfirm={async () => {
          if (!deleteId) return;
          try {
            await scheduleApi.remove(deleteId);
            push('Schedule removed.');
            setDeleteId(null);
            await load();
          } catch {
            push('Failed to remove schedule.', 'error');
          }
        }}
      />
    </div>
  );
}

function AddScheduleModal({
  dentists,
  staff,
  onClose,
  onSaved,
}: {
  dentists: Array<{ id: string; user: { firstName: string; lastName: string } }>;
  staff: Array<{ id: string; user: { firstName: string; lastName: string } }>;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [form, setForm] = useState({
    title: '',
    scheduleType: 'DENTIST',
    dentistId: '',
    staffId: '',
    dayOfWeek: 1,
    startTime: '09:00',
    endTime: '17:00',
    isAvailable: true,
    notes: '',
  });
  const { push } = useToast();

  async function submit() {
    try {
      await scheduleApi.create({
        ...form,
        dentistId: form.dentistId || undefined,
        staffId: form.staffId || undefined,
      });
      await onSaved();
    } catch (err: unknown) {
      push(
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
          'Failed to add schedule',
        'error'
      );
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <h3 className="font-display text-xl font-bold">Add Schedule</h3>
        <div className="mt-4 space-y-3">
          <input
            placeholder="Title"
            className="w-full rounded-xl border border-violet-200 px-3 py-2"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <select
            className="w-full rounded-xl border border-violet-200 px-3 py-2"
            value={form.scheduleType}
            onChange={(e) => setForm({ ...form, scheduleType: e.target.value })}
          >
            <option value="DENTIST">Dentist schedule</option>
            <option value="STAFF">Staff schedule</option>
            <option value="CLINIC_HOURS">Clinic hours</option>
            <option value="BLOCKED">Blocked time</option>
          </select>
          {form.scheduleType === 'DENTIST' && (
            <select
              className="w-full rounded-xl border border-violet-200 px-3 py-2"
              value={form.dentistId}
              onChange={(e) => setForm({ ...form, dentistId: e.target.value })}
            >
              <option value="">Assign dentist</option>
              {dentists.map((d) => (
                <option key={d.id} value={d.id}>
                  Dr. {d.user.firstName} {d.user.lastName}
                </option>
              ))}
            </select>
          )}
          {form.scheduleType === 'STAFF' && (
            <select
              className="w-full rounded-xl border border-violet-200 px-3 py-2"
              value={form.staffId}
              onChange={(e) => setForm({ ...form, staffId: e.target.value })}
            >
              <option value="">Assign staff</option>
              {staff.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.user.firstName} {s.user.lastName}
                </option>
              ))}
            </select>
          )}
          <div className="grid grid-cols-3 gap-2">
            <input
              type="number"
              min={0}
              max={6}
              className="rounded-xl border border-violet-200 px-3 py-2"
              value={form.dayOfWeek}
              onChange={(e) => setForm({ ...form, dayOfWeek: Number(e.target.value) })}
            />
            <input
              type="time"
              className="rounded-xl border border-violet-200 px-3 py-2"
              value={form.startTime}
              onChange={(e) => setForm({ ...form, startTime: e.target.value })}
            />
            <input
              type="time"
              className="rounded-xl border border-violet-200 px-3 py-2"
              value={form.endTime}
              onChange={(e) => setForm({ ...form, endTime: e.target.value })}
            />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.isAvailable}
              onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })}
            />
            Available (uncheck to block)
          </label>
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
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
