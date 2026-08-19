import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { getAnalytics, exportAnalytics } from '../../api/analytics';
import DashboardCard from '../../components/admin/DashboardCard';
import LoadingState from '../../components/admin/LoadingState';
import ErrorState from '../../components/admin/ErrorState';
import { useToast } from '../../components/admin/ToastNotification';
import {
  Banknote,
  CalendarCheck2,
  HeartHandshake,
  Timer,
  Users,
} from 'lucide-react';

const RANGES = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
  { key: 'custom', label: 'Custom' },
];

const PIE_COLORS = ['#7c3aed', '#5b2a8f', '#8b5cf6', '#2563eb', '#16a34a', '#d97706'];

export default function GeneralAnalytics() {
  const toast = useToast();
  const [range, setRange] = useState('month');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { range };
      if (range === 'custom' && from && to) {
        params.from = from;
        params.to = to;
      }
      const { data: res } = await getAnalytics(params);
      setData(res);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load analytics.');
    } finally {
      setLoading(false);
    }
  }, [range, from, to]);

  useEffect(() => {
    if (range === 'custom' && (!from || !to)) return;
    load();
  }, [load, range, from, to]);

  const handleExport = async () => {
    setExporting(true);
    try {
      const params = { range };
      if (range === 'custom' && from && to) {
        params.from = from;
        params.to = to;
      }
      const { data: blob } = await exportAnalytics(params);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dentasync-analytics-${range}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('CSV export downloaded.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Export failed.');
    } finally {
      setExporting(false);
    }
  };

  const cards = data?.cards;

  return (
    <div className="stack-gap">
      <div className="panel">
        <div className="panel-header">
          <h2>Analytics Filters</h2>
          <button type="button" className="btn btn-primary" onClick={handleExport} disabled={exporting}>
            <Download size={16} />
            {exporting ? 'Exporting…' : 'Export CSV'}
          </button>
        </div>
        <div className="toolbar">
          <div className="range-filters">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                className={`btn btn-ghost btn-sm ${range === r.key ? 'active' : ''}`}
                onClick={() => setRange(r.key)}
              >
                {r.label}
              </button>
            ))}
          </div>
          {range === 'custom' && (
            <>
              <input type="date" className="search-input" value={from} onChange={(e) => setFrom(e.target.value)} />
              <input type="date" className="search-input" value={to} onChange={(e) => setTo(e.target.value)} />
            </>
          )}
        </div>
      </div>

      {loading ? (
        <LoadingState message="Crunching analytics…" />
      ) : error ? (
        <ErrorState message={error} onRetry={load} />
      ) : data ? (
        <>
          <div className="stats-grid">
            <DashboardCard
              icon={Banknote}
              label="Total Revenue"
              value={`₱${Number(cards.totalRevenue || 0).toLocaleString()}`}
              accent="#16a34a"
            />
            <DashboardCard
              icon={HeartHandshake}
              label="Patient Satisfaction"
              value={`${cards.patientSatisfaction}/5`}
              accent="#7c3aed"
            />
            <DashboardCard
              icon={CalendarCheck2}
              label="Appointments"
              value={cards.totalAppointments}
              accent="#5b2a8f"
            />
            <DashboardCard
              icon={Users}
              label="Completed"
              value={cards.completedAppointments}
              accent="#2563eb"
            />
            <DashboardCard
              icon={Timer}
              label="Avg Queue Wait"
              value={`${cards.queuePerformance?.avgWaitMinutes ?? 0} min`}
              accent="#d97706"
            />
          </div>

          <div className="charts-grid">
            <div className="panel chart-panel">
              <h3>Appointment Trends</h3>
              <ResponsiveContainer width="100%" height={240}>
                <AreaChart data={data.charts.appointmentTrends || []}>
                  <defs>
                    <linearGradient id="apptFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#7c3aed" stopOpacity={0.4} />
                      <stop offset="100%" stopColor="#7c3aed" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#efeaf5" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="count" stroke="#7c3aed" fill="url(#apptFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="panel chart-panel">
              <h3>Appointment Status</h3>
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={data.charts.appointmentStatus || []}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label
                  >
                    {(data.charts.appointmentStatus || []).map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>

            <div className="panel chart-panel">
              <h3>Revenue Trends</h3>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={data.charts.revenueTrends || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#efeaf5" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="revenue" stroke="#5b2a8f" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <div className="panel chart-panel">
              <h3>Monthly Activity</h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={data.charts.monthlyActivity || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#efeaf5" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="appointments" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="completed" fill="#16a34a" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
