import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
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
  Activity,
} from 'lucide-react';
import { getOverview } from '../../api/dashboard';
import DashboardCard from '../../components/admin/DashboardCard';
import LoadingState from '../../components/admin/LoadingState';
import ErrorState from '../../components/admin/ErrorState';

export default function DashboardOverview() {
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
    { label: 'Total Registered Users', value: stats.totalUsers, icon: Users, accent: '#7c3aed' },
    { label: 'Active Patients', value: stats.activePatients, icon: UserRound, accent: '#5b2a8f' },
    { label: 'Active Dentists', value: stats.activeDentists, icon: Stethoscope, accent: '#2563eb' },
    { label: 'Active Staff', value: stats.activeStaff, icon: Briefcase, accent: '#4c1d7a' },
    { label: 'Pending Account Approvals', value: stats.pendingApprovals, icon: ClipboardCheck, accent: '#d97706' },
    { label: "Today's Appointments", value: stats.todaysAppointments, icon: CalendarDays, accent: '#8b5cf6' },
    { label: 'Patients Currently in Queue', value: stats.patientsInQueue, icon: ListOrdered, accent: '#2563eb' },
    { label: 'Completed Appointments', value: stats.completedAppointments, icon: CheckCircle2, accent: '#16a34a' },
    { label: 'Archived Records', value: stats.archivedRecords, icon: Archive, accent: '#6b6478' },
    {
      label: 'System Status',
      value: String(stats.systemStatus || 'online').replace(/^\w/, (c) => c.toUpperCase()),
      icon: Activity,
      accent: stats.systemStatus === 'online' ? '#16a34a' : '#d97706',
    },
  ];

  return (
    <div className="stack-gap fade-in">
      <section className="welcome-card">
        <h2>Welcome Back, Administrator</h2>
        <p>
          Your centralized command node is ready. All clinic arrays, user permissions, AI diagnostic
          parameters, and schedule matrices are operating at optimal capacity.
        </p>
        <div className="welcome-actions">
          <Link to="/admin/users" className="btn btn-primary">
            Audit Accounts
          </Link>
          <Link to="/admin/analytics" className="btn btn-secondary">
            View General Analytics
          </Link>
        </div>
      </section>

      <div className="stats-grid">
        {cards.map((c) => (
          <DashboardCard key={c.label} {...c} />
        ))}
      </div>
    </div>
  );
}
