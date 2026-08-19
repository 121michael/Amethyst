import { Router } from 'express';
import { query } from '../../db/pool.js';

const router = Router();

function dateFilter(range, from, to) {
  switch (range) {
    case 'today':
      return { clause: `appointment_date = CURRENT_DATE`, params: [] };
    case 'week':
      return { clause: `appointment_date >= date_trunc('week', CURRENT_DATE)::date`, params: [] };
    case 'month':
      return { clause: `appointment_date >= date_trunc('month', CURRENT_DATE)::date`, params: [] };
    case 'year':
      return { clause: `appointment_date >= date_trunc('year', CURRENT_DATE)::date`, params: [] };
    case 'custom':
      if (from && to) {
        return { clause: `appointment_date BETWEEN $1 AND $2`, params: [from, to] };
      }
      return { clause: `appointment_date >= date_trunc('month', CURRENT_DATE)::date`, params: [] };
    default:
      return { clause: `appointment_date >= date_trunc('month', CURRENT_DATE)::date`, params: [] };
  }
}

router.get('/', async (req, res) => {
  try {
    const { range = 'month', from, to } = req.query;
    const filter = dateFilter(range, from, to);
    const p = filter.params;
    const where = filter.clause;

    const billingWhere =
      range === 'custom' && from && to
        ? `billed_at::date BETWEEN $1 AND $2`
        : range === 'today'
          ? `billed_at::date = CURRENT_DATE`
          : range === 'week'
            ? `billed_at::date >= date_trunc('week', CURRENT_DATE)::date`
            : range === 'year'
              ? `billed_at::date >= date_trunc('year', CURRENT_DATE)::date`
              : `billed_at::date >= date_trunc('month', CURRENT_DATE)::date`;

    const [
      revenue,
      satisfaction,
      totals,
      byStatus,
      trends,
      patientGrowth,
      queuePerf,
      monthly,
    ] = await Promise.all([
      query(`SELECT COALESCE(SUM(amount),0)::float AS total FROM billing_records WHERE ${billingWhere}`, p),
      query(`SELECT COALESCE(AVG(rating),0)::float AS avg, COUNT(*)::int AS count FROM satisfaction_ratings`),
      query(
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
                COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled,
                COUNT(*) FILTER (WHERE status = 'no_show')::int AS no_show
         FROM appointments WHERE ${where}`,
        p
      ),
      query(
        `SELECT status, COUNT(*)::int AS count FROM appointments WHERE ${where} GROUP BY status`,
        p
      ),
      query(
        `SELECT appointment_date::text AS date, COUNT(*)::int AS count
         FROM appointments WHERE ${where}
         GROUP BY appointment_date ORDER BY appointment_date`,
        p
      ),
      query(
        `SELECT date_trunc('month', created_at)::date::text AS month, COUNT(*)::int AS count
         FROM patients
         GROUP BY 1 ORDER BY 1 DESC LIMIT 12`
      ),
      query(
        `SELECT
           COUNT(*)::int AS total_queued,
           COALESCE(AVG(estimated_wait_minutes),0)::float AS avg_wait,
           COUNT(*) FILTER (WHERE status = 'completed')::int AS completed_queue
         FROM queue_entries
         WHERE checked_in_at >= CURRENT_DATE - INTERVAL '30 days'`
      ),
      query(
        `SELECT to_char(appointment_date, 'Mon YYYY') AS label,
                COUNT(*)::int AS appointments,
                COUNT(*) FILTER (WHERE status = 'completed')::int AS completed
         FROM appointments
         WHERE appointment_date >= CURRENT_DATE - INTERVAL '6 months'
         GROUP BY date_trunc('month', appointment_date), to_char(appointment_date, 'Mon YYYY')
         ORDER BY date_trunc('month', appointment_date)`
      ),
    ]);

    const revenueTrend = await query(
      `SELECT to_char(billed_at, 'Mon DD') AS label, SUM(amount)::float AS revenue
       FROM billing_records
       WHERE billed_at >= CURRENT_DATE - INTERVAL '14 days'
       GROUP BY billed_at::date, to_char(billed_at, 'Mon DD')
       ORDER BY billed_at::date`
    );

    res.json({
      cards: {
        totalRevenue: revenue.rows[0].total,
        patientSatisfaction: Number(satisfaction.rows[0].avg.toFixed(2)),
        satisfactionCount: satisfaction.rows[0].count,
        totalAppointments: totals.rows[0].total,
        completedAppointments: totals.rows[0].completed,
        cancelledAppointments: totals.rows[0].cancelled,
        noShowAppointments: totals.rows[0].no_show,
        patientGrowth: patientGrowth.rows[0]?.count || 0,
        queuePerformance: {
          totalQueued: queuePerf.rows[0].total_queued,
          avgWaitMinutes: Number(queuePerf.rows[0].avg_wait.toFixed(1)),
          completed: queuePerf.rows[0].completed_queue,
        },
      },
      charts: {
        appointmentTrends: trends.rows,
        appointmentStatus: byStatus.rows,
        patientVolume: patientGrowth.rows.reverse(),
        revenueTrends: revenueTrend.rows,
        queuePerformance: [
          { name: 'Queued', value: queuePerf.rows[0].total_queued },
          { name: 'Completed', value: queuePerf.rows[0].completed_queue },
          { name: 'Avg Wait (min)', value: Number(queuePerf.rows[0].avg_wait.toFixed(1)) },
        ],
        monthlyActivity: monthly.rows,
      },
      range,
      generatedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load analytics.' });
  }
});

router.get('/export', async (req, res) => {
  try {
    const { range = 'month', from, to } = req.query;
    const filter = dateFilter(range, from, to);
    const result = await query(
      `SELECT a.appointment_date, a.start_time, a.status, a.fee, p.full_name AS patient, d.full_name AS dentist
       FROM appointments a
       LEFT JOIN patients p ON p.id = a.patient_id
       LEFT JOIN users d ON d.id = a.dentist_id
       WHERE ${filter.clause}
       ORDER BY a.appointment_date, a.start_time`,
      filter.params
    );

    const header = 'Date,Time,Patient,Dentist,Status,Fee\n';
    const rows = result.rows
      .map((r) => `${r.appointment_date},${r.start_time},${JSON.stringify(r.patient || '')},${JSON.stringify(r.dentist || '')},${r.status},${r.fee || 0}`)
      .join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="dentasync-analytics-${range}.csv"`);
    res.send(header + rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to export report.' });
  }
});

export default router;
