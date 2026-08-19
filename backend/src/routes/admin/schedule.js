import { Router } from 'express';
import { query } from '../../db/pool.js';
import { writeAudit } from '../../middleware/audit.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const [schedules, hours, appointments, blocked] = await Promise.all([
      query(
        `SELECT s.*, u.full_name, u.role, u.specialization
         FROM schedules s
         LEFT JOIN users u ON u.id = s.user_id
         ORDER BY s.day_of_week NULLS LAST, s.specific_date NULLS LAST, s.start_time`
      ),
      query(`SELECT operating_hours, clinic_name FROM clinic_settings ORDER BY id LIMIT 1`),
      query(
        `SELECT a.*, p.full_name AS patient_name, d.full_name AS dentist_name
         FROM appointments a
         LEFT JOIN patients p ON p.id = a.patient_id
         LEFT JOIN users d ON d.id = a.dentist_id
         WHERE a.appointment_date >= CURRENT_DATE - INTERVAL '1 day'
         ORDER BY a.appointment_date, a.start_time
         LIMIT 100`
      ),
      query(`SELECT * FROM schedules WHERE is_blocked = TRUE ORDER BY specific_date DESC NULLS LAST`),
    ]);

    res.json({
      schedules: schedules.rows,
      operatingHours: hours.rows[0]?.operating_hours || {},
      clinicName: hours.rows[0]?.clinic_name || 'DentaSync',
      appointments: appointments.rows,
      blocked: blocked.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load schedule data.' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { user_id, schedule_type, day_of_week, specific_date, start_time, end_time, is_blocked, block_reason, notes } = req.body;
    if (!start_time || !end_time) {
      return res.status(400).json({ message: 'Start and end time are required.' });
    }

    // Conflict check for appointments when adding availability blocks
    if (specific_date && is_blocked && user_id) {
      const conflicts = await query(
        `SELECT id FROM appointments
         WHERE dentist_id = $1 AND appointment_date = $2
           AND status NOT IN ('cancelled','no_show')
           AND start_time < $4::time AND COALESCE(end_time, start_time + INTERVAL '1 hour') > $3::time`,
        [user_id, specific_date, start_time, end_time]
      );
      if (conflicts.rows.length) {
        return res.status(409).json({ message: 'Cannot block time that conflicts with existing appointments.' });
      }
    }

    const result = await query(
      `INSERT INTO schedules (user_id, schedule_type, day_of_week, specific_date, start_time, end_time, is_blocked, block_reason, notes, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
      [user_id || null, schedule_type || 'dentist', day_of_week ?? null, specific_date || null, start_time, end_time, !!is_blocked, block_reason || null, notes || null, req.user.id]
    );

    await writeAudit({
      user: req.user,
      action: 'ADD_SCHEDULE',
      target: 'Clinic Schedule',
      targetId: result.rows[0].id,
      result: 'success',
      ip: req.ip,
    });

    res.status(201).json({ schedule: result.rows[0], message: 'Schedule added successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to add schedule.' });
  }
});

router.patch('/:id', async (req, res) => {
  try {
    const allowed = ['user_id', 'schedule_type', 'day_of_week', 'specific_date', 'start_time', 'end_time', 'is_blocked', 'block_reason', 'notes'];
    const sets = [];
    const params = [];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        params.push(req.body[key]);
        sets.push(`${key} = $${params.length}`);
      }
    }
    if (!sets.length) return res.status(400).json({ message: 'No updates provided.' });
    params.push(req.params.id);
    const result = await query(
      `UPDATE schedules SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
      params
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Schedule not found.' });
    await writeAudit({
      user: req.user,
      action: 'EDIT_SCHEDULE',
      target: 'Clinic Schedule',
      targetId: result.rows[0].id,
      result: 'success',
      ip: req.ip,
    });
    res.json({ schedule: result.rows[0], message: 'Schedule updated successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update schedule.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const result = await query(`DELETE FROM schedules WHERE id = $1 RETURNING id`, [req.params.id]);
    if (!result.rows.length) return res.status(404).json({ message: 'Schedule not found.' });
    await writeAudit({
      user: req.user,
      action: 'REMOVE_SCHEDULE',
      target: 'Clinic Schedule',
      targetId: req.params.id,
      result: 'success',
      ip: req.ip,
    });
    res.json({ message: 'Schedule removed successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to remove schedule.' });
  }
});

router.put('/operating-hours', async (req, res) => {
  try {
    const { operating_hours } = req.body;
    if (!operating_hours) return res.status(400).json({ message: 'Operating hours payload required.' });
    const result = await query(
      `UPDATE clinic_settings SET operating_hours = $1, updated_at = NOW()
       WHERE id = (SELECT id FROM clinic_settings ORDER BY id LIMIT 1)
       RETURNING *`,
      [JSON.stringify(operating_hours)]
    );
    await writeAudit({
      user: req.user,
      action: 'SET_CLINIC_HOURS',
      target: 'Clinic Settings',
      result: 'success',
      ip: req.ip,
    });
    res.json({ settings: result.rows[0], message: 'Clinic operating hours updated.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update operating hours.' });
  }
});

export default router;
