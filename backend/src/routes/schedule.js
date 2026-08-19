const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/connection');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { logAudit } = require('../services/auditService');

const router = express.Router();
router.use(authenticate, requireAdmin);

function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

router.get('/personnel/assignable', (req, res) => {
  const dentists = db.prepare(`SELECT id, full_name, system_id FROM users WHERE role = 'dentist' AND status = 'operational'`).all();
  const staff = db.prepare(`SELECT id, full_name, system_id FROM users WHERE role = 'staff' AND status = 'operational'`).all();
  res.json({ dentists, staff });
});

router.get('/hours', (req, res) => {
  const hours = db.prepare('SELECT * FROM clinic_hours ORDER BY day_of_week').all();
  res.json({ hours });
});

router.put('/hours', (req, res) => {
  const { hours } = req.body;
  if (!Array.isArray(hours)) return res.status(400).json({ message: 'hours array required' });
  const update = db.prepare('UPDATE clinic_hours SET open_time = ?, close_time = ?, is_closed = ? WHERE day_of_week = ?');
  const tx = db.transaction((rows) => {
    rows.forEach((h) => update.run(h.open_time, h.close_time, h.is_closed ? 1 : 0, h.day_of_week));
  });
  tx(hours);
  logAudit({ user: req.user, action: 'CLINIC_HOURS_UPDATE', target: 'Clinic Hours', result: 'success', ip: req.ip });
  res.json({ message: 'Clinic hours updated successfully.', hours: db.prepare('SELECT * FROM clinic_hours ORDER BY day_of_week').all() });
});

router.get('/', (req, res) => {
  const { date, roleType } = req.query;
  let sql = `
    SELECT s.*, u.full_name, u.role
    FROM schedules s
    JOIN users u ON u.id = s.user_id
    WHERE 1=1
  `;
  const params = [];
  if (date) {
    sql += ' AND s.schedule_date = ?';
    params.push(date);
  }
  if (roleType) {
    sql += ' AND s.role_type = ?';
    params.push(roleType);
  }
  sql += ' ORDER BY s.schedule_date, s.start_time';
  const schedules = db.prepare(sql).all(...params);
  const appointments = date
    ? db.prepare(`
        SELECT a.*, p.full_name as patient_name, d.dentist_code
        FROM appointments a
        JOIN patients p ON p.id = a.patient_id
        LEFT JOIN dentists d ON d.id = a.dentist_id
        WHERE a.appointment_date = ?
        ORDER BY a.start_time
      `).all(date)
    : [];
  res.json({ schedules, appointments });
});

router.post('/', (req, res) => {
  const { userId, roleType, scheduleDate, startTime, endTime, status, notes } = req.body;
  if (!userId || !roleType || !scheduleDate || !startTime || !endTime) {
    return res.status(400).json({ message: 'Missing required schedule fields' });
  }

  const conflicts = db.prepare(`
    SELECT * FROM schedules
    WHERE user_id = ? AND schedule_date = ? AND status != 'blocked'
  `).all(userId, scheduleDate);

  const hasConflict = conflicts.some((c) => overlaps(startTime, endTime, c.start_time, c.end_time) && c.status === 'booked');
  if (hasConflict) {
    return res.status(409).json({ message: 'Schedule conflicts with an existing booked slot.' });
  }

  const id = uuidv4();
  db.prepare(`
    INSERT INTO schedules (id, user_id, role_type, schedule_date, start_time, end_time, status, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, userId, roleType, scheduleDate, startTime, endTime, status || 'available', notes || null);

  logAudit({ user: req.user, action: 'SCHEDULE_CREATE', target: scheduleDate, result: 'success', ip: req.ip });
  res.status(201).json({ schedule: db.prepare('SELECT * FROM schedules WHERE id = ?').get(id), message: 'Schedule added successfully.' });
});

router.patch('/:id', (req, res) => {
  const schedule = db.prepare('SELECT * FROM schedules WHERE id = ?').get(req.params.id);
  if (!schedule) return res.status(404).json({ message: 'Schedule not found' });
  const { scheduleDate, startTime, endTime, status, notes, userId } = req.body;
  db.prepare(`
    UPDATE schedules SET
      user_id = COALESCE(?, user_id),
      schedule_date = COALESCE(?, schedule_date),
      start_time = COALESCE(?, start_time),
      end_time = COALESCE(?, end_time),
      status = COALESCE(?, status),
      notes = COALESCE(?, notes),
      updated_at = datetime('now')
    WHERE id = ?
  `).run(userId || null, scheduleDate || null, startTime || null, endTime || null, status || null, notes || null, schedule.id);
  logAudit({ user: req.user, action: 'SCHEDULE_UPDATE', target: schedule.id, result: 'success', ip: req.ip });
  res.json({ schedule: db.prepare('SELECT * FROM schedules WHERE id = ?').get(schedule.id), message: 'Schedule updated successfully.' });
});

router.delete('/:id', (req, res) => {
  const schedule = db.prepare('SELECT * FROM schedules WHERE id = ?').get(req.params.id);
  if (!schedule) return res.status(404).json({ message: 'Schedule not found' });
  db.prepare('DELETE FROM schedules WHERE id = ?').run(schedule.id);
  logAudit({ user: req.user, action: 'SCHEDULE_DELETE', target: schedule.id, result: 'warning', ip: req.ip });
  res.json({ message: 'Schedule removed successfully.' });
});

module.exports = router;
