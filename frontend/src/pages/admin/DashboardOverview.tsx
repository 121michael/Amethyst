import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Users,
  UserRound,
  Stethoscope,
  UserCog,
  UserPlus,
  CalendarCheck,
  ListOrdered,
  CheckCircle2,
  Archive,
  Activity,
} from 'lucide-react';
import DashboardCard from '../../components/admin/DashboardCard';
import { LoadingState, ErrorState } from '../../components/admin/States';
import { dashboardApi } from '../../api/client';
import type { DashboardStats } from '../../types';

export default function DashboardOverview() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  async function load() {
    setLoading(true);
    setError('');
    try {
      const { data } = await dashboardApi.stats();
      setStats(data);
    } catch {
      setError('Unable to load dashboard statistics from the database.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  if (loading) return <LoadingState label="Loading command center metrics..." />;
  if (error || !stats) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <section className="animate-fade-up overflow-hidden rounded-3xl bg-[linear-gradient(135deg,#5b21b6_0%,#7c3aed_45%,#a78bfa_100%)] p-7 text-white shadow-xl shadow-amethyst-500/20 md:p-9">
        <div className="max-w-3xl">
          <p className="text-sm font-medium uppercase tracking-[0.18em] text-violet-100">
            Command Node
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold md:text-4xl">
            Welcome Back, Administrator
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-violet-100 md:text-base">
            Your centralized command node is ready. All clinic arrays, user permissions, AI
            diagnostic parameters, and schedule matrices are operating at optimal capacity.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/admin/users')}
              className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-amethyst-800 shadow-sm transition hover:bg-violet-50"
            >
              Audit Accounts
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin/analytics')}
              className="rounded-xl border border-white/40 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
            >
              View General Analytics
            </button>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <DashboardCard title="Total Registered Users" value={stats.totalUsers} icon={Users} accent="purple" className="stagger-1" />
        <DashboardCard title="Active Patients" value={stats.activePatients} icon={UserRound} accent="blue" className="stagger-2" />
        <DashboardCard title="Active Dentists" value={stats.activeDentists} icon={Stethoscope} accent="green" className="stagger-3" />
        <DashboardCard title="Active Staff" value={stats.activeStaff} icon={UserCog} accent="amber" className="stagger-4" />
        <DashboardCard title="Pending Approvals" value={stats.pendingApprovals} icon={UserPlus} accent="rose" />
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <DashboardCard title="Today's Appointments" value={stats.todayAppointments} icon={CalendarCheck} accent="purple" />
        <DashboardCard title="Patients in Queue" value={stats.patientsInQueue} icon={ListOrdered} accent="blue" />
        <DashboardCard title="Completed Appointments" value={stats.completedAppointments} icon={CheckCircle2} accent="green" />
        <DashboardCard title="Archived Records" value={stats.archivedRecords} icon={Archive} accent="slate" />
        <DashboardCard title="System Status" value={stats.systemStatus} icon={Activity} accent="green" subtitle={`${stats.liveChannels} live channels`} />
      </section>
    </div>
  );
}
