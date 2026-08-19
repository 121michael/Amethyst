import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, UserRound, Stethoscope, BriefcaseBusiness, UserPlus,
  CalendarCheck2, ListOrdered, CircleCheckBig, Archive, Activity,
} from 'lucide-react';
import { dashboardApi } from '../../api/services';
import { ErrorState, LoadingState } from '../../components/common/Feedback';

const cards = [
  { key: 'totalUsers', label: 'Total Registered Users', icon: Users },
  { key: 'activePatients', label: 'Active Patients', icon: UserRound },
  { key: 'activeDentists', label: 'Active Dentists', icon: Stethoscope },
  { key: 'activeStaff', label: 'Active Staff', icon: BriefcaseBusiness },
  { key: 'pendingApprovals', label: 'Pending Approvals', icon: UserPlus },
  { key: 'todayAppointments', label: "Today's Appointments", icon: CalendarCheck2 },
  { key: 'patientsInQueue', label: 'Patients in Queue', icon: ListOrdered },
  { key: 'completedAppointments', label: 'Completed Appointments', icon: CircleCheckBig },
  { key: 'archivedRecords', label: 'Archived Records', icon: Archive },
  { key: 'systemOnline', label: 'System Status', icon: Activity, custom: true },
];

export default function DashboardOverview() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await dashboardApi.stats();
      setStats(data);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load dashboard statistics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState label={error} onRetry={load} />;

  return (
    <div>
      <section className="card welcome-card">
        <h3>Welcome Back, Administrator</h3>
        <p>
          Your centralized command node is ready. All clinic arrays, user permissions,
          AI diagnostic parameters, and schedule matrices are operating at optimal capacity.
        </p>
        <div className="btn-row">
          <Link to="/admin/users" className="btn btn-primary">Audit Accounts</Link>
          <Link to="/admin/analytics" className="btn btn-secondary">View General Analytics</Link>
        </div>
      </section>

      <div className="stats-grid">
        {cards.map(({ key, label, icon: Icon, custom }) => {
          const value = custom
            ? (stats.systemStatus?.infrastructureOnline ? 'Online' : 'Degraded')
            : stats[key];
          return (
            <div className="stat-card" key={key}>
              <div className="icon-wrap"><Icon size={18} /></div>
              <div className="label">{label}</div>
              <div className="value">{value}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
