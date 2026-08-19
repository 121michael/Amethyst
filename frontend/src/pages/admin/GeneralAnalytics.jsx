import { useEffect, useState } from 'react';
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  BarChart, Bar, PieChart, Pie, Cell, LineChart, Line,
} from 'recharts';
import { Download } from 'lucide-react';
import { analyticsApi } from '../../api/services';
import { ErrorState, LoadingState } from '../../components/common/Feedback';
import { useToast } from '../../context/ToastContext';

const PERIODS = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This Week' },
  { id: 'month', label: 'This Month' },
  { id: 'year', label: 'This Year' },
  { id: 'custom', label: 'Custom Date Range' },
];

const COLORS = ['#7c4db8', '#16a34a', '#d97706', '#dc2626', '#2563eb', '#9b6fd0'];

export default function GeneralAnalytics() {
  const [period, setPeriod] = useState('month');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const toast = useToast();

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const params = { period };
      if (period === 'custom') {
        params.start = customStart;
        params.end = customEnd;
      }
      const res = await analyticsApi.get(params);
      setData(res.data);
    } catch (e) {
      setError(e.response?.data?.message || 'Failed to load analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (period === 'custom' && (!customStart || !customEnd)) return;
    load();
  }, [period, customStart, customEnd]);

  const exportReport = async () => {
    try {
      const params = { period };
      if (period === 'custom') {
        params.start = customStart;
        params.end = customEnd;
      }
      const res = await analyticsApi.exportCsv(params);
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `dentasync-analytics-${period}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Report exported successfully.');
    } catch {
      toast.error('Export failed');
    }
  };

  if (loading && !data) return <LoadingState />;
  if (error && !data) return <ErrorState label={error} onRetry={load} />;

  const cards = data?.cards || {};

  return (
    <div>
      <div className="section-head">
        <div className="tabs" style={{ marginBottom: 0 }}>
          {PERIODS.map((p) => (
            <button key={p.id} className={`tab ${period === p.id ? 'active' : ''}`} onClick={() => setPeriod(p.id)}>{p.label}</button>
          ))}
        </div>
        <button className="btn btn-primary" onClick={exportReport}><Download size={16} /> Export Report</button>
      </div>

      {period === 'custom' && (
        <div className="btn-row" style={{ marginBottom: 16 }}>
          <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} />
          <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} />
        </div>
      )}

      <div className="stats-grid">
        {[
          ['Total Clinic Revenue', `₱${Number(cards.totalRevenue || 0).toLocaleString()}`],
          ['Patient Satisfaction', `${cards.patientSatisfaction || 0}%`],
          ['Total Appointments', cards.totalAppointments || 0],
          ['Completed Appointments', cards.completedAppointments || 0],
          ['Cancelled Appointments', cards.cancelledAppointments || 0],
          ['No-show Appointments', cards.noShowAppointments || 0],
          ['Patient Growth', cards.patientGrowth || 0],
          ['Queue Performance', `${cards.queuePerformance || 0} min avg`],
        ].map(([label, value]) => (
          <div className="stat-card" key={label}>
            <div className="label">{label}</div>
            <div className="value" style={{ fontSize: '1.25rem' }}>{value}</div>
          </div>
        ))}
      </div>

      <div className="charts-grid">
        <div className="card chart-card">
          <h4>Appointment Trends</h4>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={data?.charts?.appointmentTrends || []}>
              <defs>
                <linearGradient id="apptFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#7c4db8" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#7c4db8" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#efeaf6" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Area type="monotone" dataKey="count" stroke="#7c4db8" fill="url(#apptFill)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div className="card chart-card">
          <h4>Patient Volume</h4>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data?.charts?.patientVolume || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#efeaf6" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" fill="#9b6fd0" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card chart-card">
          <h4>Revenue Trends</h4>
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={data?.charts?.revenueTrends || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#efeaf6" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Line type="monotone" dataKey="amount" stroke="#5b2d91" strokeWidth={2.5} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card chart-card">
          <h4>Appointment Status</h4>
          <ResponsiveContainer width="100%" height={220}>
            <PieChart>
              <Pie data={data?.charts?.statusBreakdown || []} dataKey="count" nameKey="status" outerRadius={80} label>
                {(data?.charts?.statusBreakdown || []).map((_, i) => (
                  <Cell key={i} fill={COLORS[i % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="card chart-card">
          <h4>Queue Performance</h4>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={data?.charts?.queuePerformance || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#efeaf6" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="value" fill="#7c4db8" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card chart-card">
          <h4>Monthly Clinic Activity</h4>
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={data?.charts?.monthlyActivity || []}>
              <CartesianGrid strokeDasharray="3 3" stroke="#efeaf6" />
              <XAxis dataKey="month" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Area type="monotone" dataKey="count" stroke="#4c2880" fill="rgba(124,77,184,0.2)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
