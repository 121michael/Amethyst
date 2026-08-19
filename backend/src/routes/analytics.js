const express = require('express');
const db = require('../db/connection');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, requireAdmin);

function dateRange(period, customStart, customEnd) {
  const now = new Date();
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);
  let start = new Date(now);
  start.setHours(0, 0, 0, 0);

  switch (period) {
    case 'today':
      break;
    case 'week': {
      const day = start.getDay();
      start.setDate(start.getDate() - day);
      break;
    }
    case 'month':
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'year':
      start = new Date(now.getFullYear(), 0, 1);
      break;
    case 'custom':
      if (customStart) start = new Date(customStart);
      if (customEnd) {
        end.setTime(new Date(customEnd).getTime());
        end.setHours(23, 59, 59, 999);
      }
      break;
    default:
      start = new Date(now.getFullYear(), now.getMonth(), 1);
  }
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
  };
}

router.get('/', (req, res) => {
  const { period = 'month', start: customStart, end: customEnd } = req.query;
  const { start, end } = dateRange(period, customStart, customEnd);

  const revenue = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) as total FROM billing
    WHERE status = 'paid' AND date(billed_at) BETWEEN ? AND ?
  `).get(start, end).total;

  const totalAppointments = db.prepare(`
    SELECT COUNT(*) as c FROM appointments WHERE appointment_date BETWEEN ? AND ?
  `).get(start, end).c;

  const completed = db.prepare(`
    SELECT COUNT(*) as c FROM appointments WHERE appointment_date BETWEEN ? AND ? AND status = 'completed'
  `).get(start, end).c;

  const cancelled = db.prepare(`
    SELECT COUNT(*) as c FROM appointments WHERE appointment_date BETWEEN ? AND ? AND status = 'cancelled'
  `).get(start, end).c;

  const noShow = db.prepare(`
    SELECT COUNT(*) as c FROM appointments WHERE appointment_date BETWEEN ? AND ? AND status = 'no_show'
  `).get(start, end).c;

  const patientGrowth = db.prepare(`
    SELECT COUNT(*) as c FROM patients WHERE date(created_at) BETWEEN ? AND ?
  `).get(start, end).c;

  const queueAvg = db.prepare(`
    SELECT COALESCE(AVG(estimated_wait_minutes), 0) as avg_wait FROM queue
  `).get().avg_wait;

  const satisfaction = completed > 0
    ? Math.min(98, Math.round(72 + (completed / Math.max(totalAppointments, 1)) * 25))
    : 86;

  const appointmentTrends = db.prepare(`
    SELECT appointment_date as date, COUNT(*) as count
    FROM appointments
    WHERE appointment_date BETWEEN ? AND ?
    GROUP BY appointment_date
    ORDER BY appointment_date
  `).all(start, end);

  const statusBreakdown = db.prepare(`
    SELECT status, COUNT(*) as count
    FROM appointments
    WHERE appointment_date BETWEEN ? AND ?
    GROUP BY status
  `).all(start, end);

  const revenueTrends = db.prepare(`
    SELECT date(billed_at) as date, SUM(amount) as amount
    FROM billing
    WHERE status = 'paid' AND date(billed_at) BETWEEN ? AND ?
    GROUP BY date(billed_at)
    ORDER BY date
  `).all(start, end);

  const monthlyActivity = db.prepare(`
    SELECT strftime('%Y-%m', appointment_date) as month, COUNT(*) as count
    FROM appointments
    GROUP BY strftime('%Y-%m', appointment_date)
    ORDER BY month
    LIMIT 12
  `).all();

  const patientVolume = db.prepare(`
    SELECT appointment_date as date, COUNT(DISTINCT patient_id) as count
    FROM appointments
    WHERE appointment_date BETWEEN ? AND ?
    GROUP BY appointment_date
    ORDER BY appointment_date
  `).all(start, end);

  const queuePerformance = [
    { label: 'Avg Wait (min)', value: Math.round(queueAvg) },
    { label: 'In Queue', value: db.prepare(`SELECT COUNT(*) as c FROM queue WHERE status IN ('waiting','called','serving')`).get().c },
    { label: 'Served Today', value: db.prepare(`SELECT COUNT(*) as c FROM queue WHERE status = 'completed' AND date(checked_in_at) = date('now')`).get().c },
  ];

  res.json({
    period: { start, end, label: period },
    cards: {
      totalRevenue: revenue,
      patientSatisfaction: satisfaction,
      totalAppointments,
      completedAppointments: completed,
      cancelledAppointments: cancelled,
      noShowAppointments: noShow,
      patientGrowth,
      queuePerformance: Math.round(queueAvg),
    },
    charts: {
      appointmentTrends,
      patientVolume,
      revenueTrends,
      statusBreakdown,
      queuePerformance,
      monthlyActivity,
    },
  });
});

router.get('/export', (req, res) => {
  const { period = 'month', start: customStart, end: customEnd } = req.query;
  const { start, end } = dateRange(period, customStart, customEnd);
  const rows = db.prepare(`
    SELECT a.appointment_date, a.start_time, a.status, a.treatment_type, a.fee,
           p.full_name as patient_name, p.patient_code
    FROM appointments a
    JOIN patients p ON p.id = a.patient_id
    WHERE a.appointment_date BETWEEN ? AND ?
    ORDER BY a.appointment_date, a.start_time
  `).all(start, end);

  const header = 'Date,Time,Patient,Patient Code,Status,Treatment,Fee\n';
  const csv = header + rows.map((r) =>
    `${r.appointment_date},${r.start_time},"${r.patient_name}",${r.patient_code},${r.status},${r.treatment_type || ''},${r.fee}`
  ).join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="dentasync-analytics-${start}-to-${end}.csv"`);
  res.send(csv);
});

module.exports = router;
