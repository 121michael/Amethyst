import { Router } from 'express';
import { query } from '../../db/pool.js';

const router = Router();

router.get('/overview', async (req, res) => {
  try {
    const [
      users,
      patients,
      dentists,
      staff,
      pending,
      todayAppts,
      queue,
      completedToday,
      archived,
      settings,
      revenue,
    ] = await Promise.all([
      query(`SELECT COUNT(*)::int AS c FROM users WHERE status != 'archived'`),
      query(`SELECT COUNT(*)::int AS c FROM patients WHERE record_status = 'active'`),
      query(`SELECT COUNT(*)::int AS c FROM users WHERE role = 'dentist' AND status = 'active'`),
      query(`SELECT COUNT(*)::int AS c FROM users WHERE role = 'staff' AND status = 'active'`),
      query(`SELECT COUNT(*)::int AS c FROM users WHERE status = 'pending'`),
      query(`SELECT COUNT(*)::int AS c FROM appointments WHERE appointment_date = CURRENT_DATE`),
      query(`SELECT COUNT(*)::int AS c FROM queue_entries WHERE status IN ('waiting','called','in_treatment') AND checked_in_at::date = CURRENT_DATE`),
      query(`SELECT COUNT(*)::int AS c FROM appointments WHERE appointment_date = CURRENT_DATE AND status = 'completed'`),
      query(`SELECT COUNT(*)::int AS c FROM archived_records WHERE status = 'archived'`),
      query(`SELECT * FROM clinic_settings ORDER BY id LIMIT 1`),
      query(`SELECT COALESCE(SUM(amount),0)::float AS total FROM billing_records WHERE billed_at::date = CURRENT_DATE`),
    ]);

    res.json({
      stats: {
        totalUsers: users.rows[0].c,
        activePatients: patients.rows[0].c,
        activeDentists: dentists.rows[0].c,
        activeStaff: staff.rows[0].c,
        pendingApprovals: pending.rows[0].c,
        todaysAppointments: todayAppts.rows[0].c,
        patientsInQueue: queue.rows[0].c,
        completedAppointments: completedToday.rows[0].c,
        archivedRecords: archived.rows[0].c,
        todayRevenue: revenue.rows[0].total,
        systemStatus: settings.rows[0]?.infrastructure_status || 'online',
        activeTerminals: settings.rows[0]?.active_terminals || 0,
        clinicName: settings.rows[0]?.clinic_name || 'DentaSync',
      },
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load dashboard overview.' });
  }
});

router.get('/system-status', async (req, res) => {
  try {
    const settings = await query(`SELECT * FROM clinic_settings ORDER BY id LIMIT 1`);
    const dbCheck = await query(`SELECT 1 AS ok`);
    res.json({
      infrastructureStatus: settings.rows[0]?.infrastructure_status || 'online',
      activeTerminals: settings.rows[0]?.active_terminals || 0,
      databaseOnline: !!dbCheck.rows[0]?.ok,
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    res.status(500).json({
      infrastructureStatus: 'degraded',
      activeTerminals: 0,
      databaseOnline: false,
      serverTime: new Date().toISOString(),
    });
  }
});

export default router;
