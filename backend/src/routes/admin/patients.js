import { Router } from 'express';
import { query } from '../../db/pool.js';
import { writeAudit } from '../../middleware/audit.js';

const router = Router();

function ageFromDob(dob) {
  if (!dob) return null;
  const birth = new Date(dob);
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) age--;
  return age;
}

router.get('/', async (req, res) => {
  try {
    const { q, status } = req.query;
    const clauses = ['1=1'];
    const params = [];
    if (status) {
      params.push(status);
      clauses.push(`record_status = $${params.length}`);
    } else {
      clauses.push(`record_status != 'deleted'`);
    }
    if (q) {
      params.push(`%${q}%`);
      clauses.push(`(full_name ILIKE $${params.length} OR patient_code ILIKE $${params.length} OR phone ILIKE $${params.length} OR email ILIKE $${params.length} OR COALESCE(last_treatment,'') ILIKE $${params.length})`);
    }

    const result = await query(
      `SELECT * FROM patients WHERE ${clauses.join(' AND ')} ORDER BY updated_at DESC`,
      params
    );

    const patients = result.rows.map((p) => ({
      ...p,
      age: ageFromDob(p.date_of_birth),
    }));

    res.json({ patients });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load patients.' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const patient = await query(`SELECT * FROM patients WHERE id = $1`, [req.params.id]);
    if (!patient.rows.length) return res.status(404).json({ message: 'Patient not found.' });

    const [treatments, appointments, billing] = await Promise.all([
      query(`SELECT t.*, u.full_name AS dentist_name FROM treatments t LEFT JOIN users u ON u.id = t.dentist_id WHERE t.patient_id = $1 ORDER BY treated_at DESC`, [req.params.id]),
      query(`SELECT a.*, u.full_name AS dentist_name FROM appointments a LEFT JOIN users u ON u.id = a.dentist_id WHERE a.patient_id = $1 ORDER BY appointment_date DESC, start_time DESC`, [req.params.id]),
      query(`SELECT * FROM billing_records WHERE patient_id = $1 ORDER BY billed_at DESC`, [req.params.id]),
    ]);

    res.json({
      patient: { ...patient.rows[0], age: ageFromDob(patient.rows[0].date_of_birth) },
      treatments: treatments.rows,
      appointments: appointments.rows,
      billing: billing.rows,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load patient profile.' });
  }
});

router.post('/', async (req, res) => {
  try {
    const { full_name, email, phone, date_of_birth, sex, address, last_treatment, allergies, medical_notes } = req.body;
    if (!full_name) return res.status(400).json({ message: 'Full name is required.' });
    const count = await query(`SELECT COUNT(*)::int AS c FROM patients`);
    const patient_code = `PT-${String(count.rows[0].c + 1).padStart(4, '0')}`;
    const result = await query(
      `INSERT INTO patients (patient_code, full_name, email, phone, date_of_birth, sex, address, last_treatment, allergies, medical_notes, record_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'active')
       RETURNING *`,
      [patient_code, full_name, email || null, phone || null, date_of_birth || null, sex || null, address || null, last_treatment || null, allergies || null, medical_notes || null]
    );
    await writeAudit({
      user: req.user,
      action: 'CREATE_PATIENT',
      target: full_name,
      targetId: result.rows[0].id,
      result: 'success',
      ip: req.ip,
    });
    res.status(201).json({ patient: result.rows[0], message: 'Patient created successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to create patient.' });
  }
});

router.patch('/:id', async (req, res) => {
  try {
    const allowed = ['full_name', 'email', 'phone', 'date_of_birth', 'sex', 'address', 'last_treatment', 'allergies', 'medical_notes', 'blood_type'];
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
      `UPDATE patients SET ${sets.join(', ')}, updated_at = NOW() WHERE id = $${params.length} RETURNING *`,
      params
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Patient not found.' });
    await writeAudit({
      user: req.user,
      action: 'UPDATE_PATIENT',
      target: result.rows[0].full_name,
      targetId: result.rows[0].id,
      result: 'success',
      ip: req.ip,
    });
    res.json({ patient: result.rows[0], message: 'Patient information updated.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update patient.' });
  }
});

router.post('/:id/archive', async (req, res) => {
  try {
    const result = await query(
      `UPDATE patients SET record_status = 'archived', archived_at = NOW(), archived_by = $1, updated_at = NOW()
       WHERE id = $2 RETURNING *`,
      [req.user.id, req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Patient not found.' });
    await query(
      `INSERT INTO archived_records (record_id, record_type, name, payload, archived_by, status)
       VALUES ($1,'patient',$2,$3,$4,'archived')`,
      [result.rows[0].id, result.rows[0].full_name, JSON.stringify(result.rows[0]), req.user.id]
    );
    if (result.rows[0].user_id) {
      await query(`UPDATE users SET status = 'archived', archived_at = NOW(), archived_by = $1 WHERE id = $2`, [
        req.user.id,
        result.rows[0].user_id,
      ]);
    }
    await writeAudit({
      user: req.user,
      action: 'ARCHIVE_PATIENT',
      target: result.rows[0].full_name,
      targetId: result.rows[0].id,
      result: 'success',
      ip: req.ip,
    });
    res.json({ message: 'Patient record archived successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to archive patient.' });
  }
});

router.post('/:id/restore', async (req, res) => {
  try {
    const result = await query(
      `UPDATE patients SET record_status = 'active', archived_at = NULL, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'Patient not found.' });
    await query(
      `UPDATE archived_records SET status = 'restored', restored_at = NOW()
       WHERE record_id = $1 AND record_type = 'patient' AND status = 'archived'`,
      [req.params.id]
    );
    if (result.rows[0].user_id) {
      await query(`UPDATE users SET status = 'active', archived_at = NULL WHERE id = $1`, [result.rows[0].user_id]);
    }
    await writeAudit({
      user: req.user,
      action: 'RESTORE_PATIENT',
      target: result.rows[0].full_name,
      targetId: result.rows[0].id,
      result: 'success',
      ip: req.ip,
    });
    res.json({ message: 'Patient record restored successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to restore patient.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const existing = await query(`SELECT * FROM patients WHERE id = $1`, [req.params.id]);
    if (!existing.rows.length) return res.status(404).json({ message: 'Patient not found.' });
    await query(`DELETE FROM patients WHERE id = $1`, [req.params.id]);
    await writeAudit({
      user: req.user,
      action: 'DELETE_PATIENT',
      target: existing.rows[0].full_name,
      targetId: existing.rows[0].id,
      result: 'warning',
      ip: req.ip,
    });
    res.json({ message: 'Patient record permanently deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete patient.' });
  }
});

export default router;
