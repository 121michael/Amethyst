import { useCallback, useEffect, useState } from 'react';
import {
  Users,
  UserRound,
  Stethoscope,
  Briefcase,
  ClipboardCheck,
  CalendarDays,
  ListOrdered,
  CheckCircle2,
  Archive,
  Banknote,
} from 'lucide-react';
import { getOverview } from '../../api/dashboard';
import { useAuth } from '../../context/AuthContext';
import DashboardCard from '../../components/admin/DashboardCard';
import LoadingState from '../../components/admin/LoadingState';
import ErrorState from '../../components/admin/ErrorState';

export default function DashboardOverview() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await getOverview();
      setStats(data.stats);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState message="Loading dashboard overview…" />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!stats) return null;

  const cards = [
    { label: 'Total Users', value: stats.totalUsers, icon: Users, accent: '#7c3aed' },
    { label: 'Active Patients', value: stats.activePatients, icon: UserRound, accent: '#5b2a8f' },
    { label: 'Active Dentists', value: stats.activeDentists, icon: Stethoscope, accent: '#2563eb' },
    { label: 'Active Staff', value: stats.activeStaff, icon: Briefcase, accent: '#4c1d7a' },
    { label: 'Pending Approvals', value: stats.pendingApprovals, icon: ClipboardCheck, accent: '#d97706' },
    { label: "Today's Appointments", value: stats.todaysAppointments, icon: CalendarDays, accent: '#8b5cf6' },
    { label: 'Patients in Queue', value: stats.patientsInQueue, icon: ListOrdered, accent: '#2563eb' },
    { label: 'Completed Today', value: stats.completedAppointments, icon: CheckCircle2, accent: '#16a34a' },
    { label: 'Archived Records', value: stats.archivedRecords, icon: Archive, accent: '#6b6478' },
    {
      label: "Today's Revenue",
      value: `₱${Number(stats.todayRevenue || 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}`,
      icon: Banknote,
      accent: '#16a34a',
    },
  ];

  return (
    <div className="stack-gap">
      <section className="welcome-card">
        <h2>Welcome back, {user?.full_name || 'Administrator'}</h2>
        <p>
          {stats.clinicName || 'DentaSync'} Amethyst command center is operational. Monitor clinic
          activity, approvals, and infrastructure from this overview.
        </p>
      </section>

      <div className="stats-grid">
        {cards.map((c) => (
          <DashboardCard key={c.label} {...c} />
        ))}
      </div>
    </div>
  );
}
