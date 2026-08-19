const express = require('express');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/connection');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { logAudit } = require('../services/auditService');

const router = express.Router();
router.use(authenticate, requireAdmin);

function mapPatient(p) {
  return {
    id: p.id,
    userId: p.user_id,
    patientCode: p.patient_code,
    fullName: p.full_name,
    email: p.email,
    phone: p.phone,
    age: p.age,
    sex: p.sex,
    address: p.address,
    lastTreatment: p.last_treatment,
    recordStatus: p.record_status,
    createdAt: p.created_at,
    updatedAt: p.updated_at,
    archivedAt: p.archived_at,
  };
}

router.get('/', (req, res) => {
  const { q, status } = req.query;
  let sql = `SELECT * FROM patients WHERE 1=1`;
  const params = [];
  if (status) {
    sql += ` AND record_status = ?`;
    params.push(status);
  } else {
    sql += ` AND record_status = 'active'`;
  }
  if (q) {
    sql += ` AND (full_name LIKE ? OR patient_code LIKE ? OR phone LIKE ? OR email LIKE ? OR last_treatment LIKE ?)`;
    const like = `%${q}%`;
    params.push(like, like, like, like, like);
  }
  sql += ` ORDER BY updated_at DESC`;
  res.json({ patients: db.prepare(sql).all(...params).map(mapPatient) });
});

router.get('/:id', (req, res) => {
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
  if (!patient) return res.status(404).json({ message: 'Patient not found' });
  const treatments = db.prepare('SELECT * FROM treatments WHERE patient_id = ? ORDER BY treatment_date DESC').all(patient.id);
  const appointments = db.prepare('SELECT * FROM appointments WHERE patient_id = ? ORDER BY appointment_date DESC, start_time DESC').all(patient.id);
  const billing = db.prepare('SELECT * FROM billing WHERE patient_id = ? ORDER BY billed_at DESC').all(patient.id);
  res.json({
    patient: mapPatient(patient),
    treatments,
    appointments,
    billing,
  });
});

router.post('/', (req, res) => {
  const { fullName, email, phone, age, sex, address, lastTreatment } = req.body;
  if (!fullName) return res.status(400).json({ message: 'Full name is required' });
  const count = db.prepare('SELECT COUNT(*) as c FROM patients').get().c + 1;
  const id = uuidv4();
  const code = `P-${new Date().getFullYear()}-${String(count).padStart(3, '0')}`;
  db.prepare(`
    INSERT INTO patients (id, patient_code, full_name, email, phone, age, sex, address, last_treatment, record_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
  `).run(id, code, fullName, email || null, phone || null, age || null, sex || null, address || null, lastTreatment || null);
  logAudit({ user: req.user, action: 'PATIENT_CREATE', target: fullName, result: 'success', ip: req.ip });
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(id);
  res.status(201).json({ patient: mapPatient(patient), message: 'Patient added successfully.' });
});

router.patch('/:id', (req, res) => {
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
  if (!patient) return res.status(404).json({ message: 'Patient not found' });
  const { fullName, email, phone, age, sex, address, lastTreatment } = req.body;
  db.prepare(`
    UPDATE patients SET
      full_name = COALESCE(?, full_name),
      email = COALESCE(?, email),
      phone = COALESCE(?, phone),
      age = COALESCE(?, age),
      sex = COALESCE(?, sex),
      address = COALESCE(?, address),
      last_treatment = COALESCE(?, last_treatment),
      updated_at = datetime('now')
    WHERE id = ?
  `).run(fullName || null, email || null, phone || null, age ?? null, sex || null, address || null, lastTreatment || null, patient.id);
  logAudit({ user: req.user, action: 'PATIENT_UPDATE', target: patient.full_name, result: 'success', ip: req.ip });
  res.json({ patient: mapPatient(db.prepare('SELECT * FROM patients WHERE id = ?').get(patient.id)), message: 'Patient information updated.' });
});

router.post('/:id/archive', (req, res) => {
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
  if (!patient) return res.status(404).json({ message: 'Patient not found' });
  db.prepare(`UPDATE patients SET record_status = 'archived', archived_at = datetime('now'), archived_by = ?, updated_at = datetime('now') WHERE id = ?`).run(req.user.id, patient.id);
  db.prepare(`
    INSERT INTO archived_records (id, record_id, record_type, name, archived_by, status, payload)
    VALUES (?, ?, 'patient', ?, ?, 'archived', ?)
  `).run(uuidv4(), patient.id, patient.full_name, req.user.id, JSON.stringify({ patient_code: patient.patient_code }));
  logAudit({ user: req.user, action: 'PATIENT_ARCHIVE', target: patient.full_name, result: 'warning', ip: req.ip });
  res.json({ message: 'Patient record archived successfully.' });
});

router.post('/:id/restore', (req, res) => {
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
  if (!patient) return res.status(404).json({ message: 'Patient not found' });
  db.prepare(`UPDATE patients SET record_status = 'active', archived_at = NULL, archived_by = NULL, updated_at = datetime('now') WHERE id = ?`).run(patient.id);
  db.prepare(`UPDATE archived_records SET status = 'restored' WHERE record_id = ? AND record_type = 'patient'`).run(patient.id);
  logAudit({ user: req.user, action: 'PATIENT_RESTORE', target: patient.full_name, result: 'success', ip: req.ip });
  res.json({ message: 'Patient record restored successfully.' });
});

router.delete('/:id', (req, res) => {
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(req.params.id);
  if (!patient) return res.status(404).json({ message: 'Patient not found' });
  db.prepare('DELETE FROM treatments WHERE patient_id = ?').run(patient.id);
  db.prepare('DELETE FROM billing WHERE patient_id = ?').run(patient.id);
  db.prepare('DELETE FROM queue WHERE patient_id = ?').run(patient.id);
  db.prepare('DELETE FROM appointments WHERE patient_id = ?').run(patient.id);
  db.prepare('DELETE FROM patients WHERE id = ?').run(patient.id);
  db.prepare(`DELETE FROM archived_records WHERE record_id = ? AND record_type = 'patient'`).run(patient.id);
  logAudit({ user: req.user, action: 'PATIENT_DELETE', target: patient.full_name, result: 'warning', ip: req.ip });
  res.json({ message: 'Patient record permanently deleted.' });
});

module.exports = router;
