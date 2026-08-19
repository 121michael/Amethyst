import { useEffect, useState, type ReactNode } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { analyticsApi } from '../../api/client';
import DashboardCard from '../../components/admin/DashboardCard';
import { ErrorState, LoadingState } from '../../components/admin/States';
import {
  Banknote,
  Smile,
  CalendarDays,
  CheckCircle2,
  XCircle,
  UserX,
  TrendingUp,
  Timer,
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';

const COLORS = ['#7c3aed', '#22c55e', '#f59e0b', '#ef4444', '#0ea5e9'];

export default function AnalyticsPage() {
  const [period, setPeriod] = useState('month');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState<{
    summary: Record<string, number>;
    charts: Record<string, unknown>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const { push } = useToast();

  async function load(nextPeriod = period) {
    setLoading(true);
    setError('');
    try {
      const { data: res } = await analyticsApi.get({
        period: nextPeriod,
        from: from || undefined,
        to: to || undefined,
      });
      setData(res);
    } catch {
      setError('Failed to load analytics from backend.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function exportReport() {
    try {
      const res = await analyticsApi.export({ period, from: from || undefined, to: to || undefined });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `dentasync-report-${period}.csv`;
      a.click();
      push('Report exported successfully.');
    } catch {
      push('Export failed.', 'error');
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-xl font-bold">General Operations Analytics</h2>
            <p className="text-sm text-slate-500">Management-level monitoring from live clinic data</p>
          </div>
          <button
            type="button"
            onClick={exportReport}
            className="inline-flex items-center gap-2 rounded-xl border border-violet-200 px-4 py-2.5 text-sm font-semibold text-amethyst-800"
          >
            <Download size={16} /> Export Report
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            ['today', 'Today'],
            ['week', 'This Week'],
            ['month', 'This Month'],
            ['year', 'This Year'],
            ['custom', 'Custom Date Range'],
          ].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setPeriod(id);
                if (id !== 'custom') load(id);
              }}
              className={`rounded-xl px-3.5 py-2 text-sm font-semibold ${
                period === id ? 'bg-amethyst-700 text-white' : 'bg-violet-50 text-amethyst-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        {period === 'custom' && (
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-xl border border-violet-200 px-3 py-2 text-sm"
            />
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-xl border border-violet-200 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => load('custom')}
              className="rounded-xl bg-amethyst-700 px-4 py-2 text-sm font-semibold text-white"
            >
              Apply
            </button>
          </div>
        )}
      </section>

      {loading ? (
        <LoadingState />
      ) : error || !data ? (
        <ErrorState message={error} onRetry={() => load()} />
      ) : (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <DashboardCard
              title="Total Clinic Revenue"
              value={`₱${Number(data.summary.totalRevenue).toLocaleString()}`}
              icon={Banknote}
              accent="purple"
            />
            <DashboardCard
              title="Patient Satisfaction"
              value={`${data.summary.patientSatisfaction}/5`}
              icon={Smile}
              accent="green"
            />
            <DashboardCard
              title="Total Appointments"
              value={data.summary.totalAppointments}
              icon={CalendarDays}
              accent="blue"
            />
            <DashboardCard
              title="Completed Appointments"
              value={data.summary.completedAppointments}
              icon={CheckCircle2}
              accent="green"
            />
            <DashboardCard
              title="Cancelled Appointments"
              value={data.summary.cancelledAppointments}
              icon={XCircle}
              accent="rose"
            />
            <DashboardCard
              title="No-show Appointments"
              value={data.summary.noShowAppointments}
              icon={UserX}
              accent="amber"
            />
            <DashboardCard
              title="Patient Growth"
              value={data.summary.patientGrowth}
              icon={TrendingUp}
              accent="blue"
            />
            <DashboardCard
              title="Queue Performance (avg wait)"
              value={`${data.summary.queuePerformance} min`}
              icon={Timer}
              accent="slate"
            />
          </section>

          <section className="grid gap-4 xl:grid-cols-2">
            <ChartCard title="Appointment Trends">
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={(data.charts.appointmentTrends as object[]) || []}>
                  <defs>
                    <linearGradient id="appt" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ede9fe" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="count" stroke="#7c3aed" fill="url(#appt)" />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Patient Volume">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={(data.charts.patientVolume as object[]) || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ede9fe" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#8b5cf6" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Revenue Trends">
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={(data.charts.revenueTrends as object[]) || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ede9fe" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="amount" stroke="#22c55e" fill="#bbf7d0" />
                </AreaChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Appointment Status">
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie
                    data={(data.charts.statusBreakdown as Array<{ name: string; value: number }>) || []}
                    dataKey="value"
                    nameKey="name"
                    outerRadius={90}
                    label
                  >
                    {((data.charts.statusBreakdown as unknown[]) || []).map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Monthly Clinic Activity">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={(data.charts.monthlyActivity as object[]) || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ede9fe" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="appointments" fill="#6d28d9" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Queue Performance">
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={(data.charts.queuePerformance as object[]) || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ede9fe" />
                  <XAxis dataKey="queueNumber" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="wait" fill="#0ea5e9" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
          </section>
        </>
      )}
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm">
      <h3 className="mb-3 font-display text-lg font-bold text-slate-900">{title}</h3>
      {children}
    </div>
  );
}
