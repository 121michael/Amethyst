import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../../db/pool.js';
import { writeAudit } from '../../middleware/audit.js';

const router = Router();

function nextSystemId(prefix, count) {
  return `${prefix}-${String(count + 1).padStart(4, '0')}`;
}

router.get('/', async (req, res) => {
  try {
    const { role, status, q } = req.query;
    const clauses = [`status != 'archived'`];
    const params = [];

    if (role) {
      params.push(role);
      clauses.push(`role = $${params.length}`);
    }
    if (status) {
      params.push(status);
      clauses.push(`status = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      clauses.push(`(full_name ILIKE $${params.length} OR email ILIKE $${params.length} OR system_id ILIKE $${params.length} OR phone ILIKE $${params.length})`);
    }

    const result = await query(
      `SELECT id, system_id, email, full_name, phone, role, operational_role, status, specialization, license_number,
              avatar_initials, verified_at, approved_at, last_login_at, created_at, date_of_birth, sex
       FROM users
       WHERE ${clauses.join(' AND ')}
       ORDER BY created_at DESC`,
      params
    );
    res.json({ users: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to list users.' });
  }
});

router.get('/pending', async (req, res) => {
  try {
    const result = await query(
      `SELECT id, system_id, email, full_name, phone, role, operational_role, status, created_at
       FROM users WHERE status = 'pending' ORDER BY created_at ASC`
    );
    res.json({ requests: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load pending registrations.' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const result = await query(
      `SELECT id, system_id, email, full_name, phone, role, operational_role, status, specialization, license_number,
              avatar_initials, verified_at, approved_at, last_login_at, created_at, date_of_birth, sex, address
       FROM users WHERE id = $1`,
      [req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'User not found.' });

    const activity = await query(
      `SELECT id, action, target, result, created_at, ip_address
       FROM audit_logs WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
      [req.params.id]
    );

    res.json({ user: result.rows[0], activity: activity.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load user.' });
  }
});

router.post('/', async (req, res) => {
  try {
    const {
      email,
      password = 'Temp@12345',
      full_name,
      phone,
      role = 'staff',
      operational_role,
      specialization,
      license_number,
      status = 'active',
    } = req.body;

    if (!email || !full_name) {
      return res.status(400).json({ message: 'Full name and email are required.' });
    }

    const prefix = role === 'dentist' ? 'DEN' : role === 'patient' ? 'PAT' : role === 'administrator' ? 'ADM' : 'STF';
    const count = await query(`SELECT COUNT(*)::int AS c FROM users WHERE role = $1`, [role]);
    const system_id = nextSystemId(prefix, count.rows[0].c);
    const password_hash = await bcrypt.hash(password, 10);
    const initials = full_name
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const result = await query(
      `INSERT INTO users (system_id, email, password_hash, full_name, phone, role, operational_role, status, specialization, license_number, avatar_initials, verified_at, approved_at, approved_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11, CASE WHEN $8 = 'active' THEN NOW() ELSE NULL END, CASE WHEN $8 = 'active' THEN NOW() ELSE NULL END, $12)
       RETURNING id, system_id, email, full_name, phone, role, operational_role, status, specialization, avatar_initials, created_at`,
      [system_id, email, password_hash, full_name, phone || null, role, operational_role || null, status, specialization || null, license_number || null, initials, req.user.id]
    );

    if (role === 'patient' && status === 'active') {
      const pCount = await query(`SELECT COUNT(*)::int AS c FROM patients`);
      await query(
        `INSERT INTO patients (user_id, patient_code, full_name, email, phone, record_status)
         VALUES ($1,$2,$3,$4,$5,'active')`,
        [result.rows[0].id, nextSystemId('PT', pCount.rows[0].c), full_name, email, phone || null]
      );
    }

    await writeAudit({
      user: req.user,
      action: 'PROVISION_USER',
      target: full_name,
      targetId: result.rows[0].id,
      result: 'success',
      ip: req.ip,
    });

    res.status(201).json({ user: result.rows[0], message: 'Profile provisioned successfully.' });
  } catch (err) {
    console.error(err);
    if (err.code === '23505') return res.status(409).json({ message: 'Email already exists.' });
    res.status(500).json({ message: 'Failed to create user.' });
  }
});

router.patch('/:id', async (req, res) => {
  try {
    const allowed = ['full_name', 'phone', 'operational_role', 'specialization', 'license_number', 'role', 'address', 'sex', 'date_of_birth', 'email'];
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
      `UPDATE users SET ${sets.join(', ')}, updated_at = NOW()
       WHERE id = $${params.length}
       RETURNING id, system_id, email, full_name, phone, role, operational_role, status, specialization, avatar_initials`,
      params
    );
    if (!result.rows.length) return res.status(404).json({ message: 'User not found.' });

    await writeAudit({
      user: req.user,
      action: 'UPDATE_USER',
      target: result.rows[0].full_name,
      targetId: result.rows[0].id,
      result: 'success',
      ip: req.ip,
      metadata: { fields: Object.keys(req.body) },
    });

    res.json({ user: result.rows[0], message: 'Account updated successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update user.' });
  }
});

async function setStatus(req, res, status, action, message) {
  try {
    const extras =
      status === 'active'
        ? ', verified_at = COALESCE(verified_at, NOW()), approved_at = NOW(), approved_by = $2, archived_at = NULL'
        : status === 'archived'
          ? ', archived_at = NOW(), archived_by = $2'
          : '';
    const result = await query(
      `UPDATE users SET status = $1, updated_at = NOW()${extras}
       WHERE id = $3
       RETURNING id, system_id, email, full_name, phone, role, operational_role, status`,
      [status, req.user.id, req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'User not found.' });

    if (status === 'archived') {
      await query(
        `INSERT INTO archived_records (record_id, record_type, name, payload, archived_by, status)
         VALUES ($1,'user',$2,$3,$4,'archived')`,
        [result.rows[0].id, result.rows[0].full_name, JSON.stringify(result.rows[0]), req.user.id]
      );
    }

    if (status === 'active' && result.rows[0].role === 'patient') {
      await query(
        `UPDATE patients SET record_status = 'active', archived_at = NULL WHERE user_id = $1`,
        [result.rows[0].id]
      );
    }

    await writeAudit({
      user: req.user,
      action,
      target: result.rows[0].full_name,
      targetId: result.rows[0].id,
      result: 'success',
      ip: req.ip,
    });

    res.json({ user: result.rows[0], message });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update account status.' });
  }
}

router.post('/:id/approve', (req, res) => setStatus(req, res, 'active', 'APPROVE_USER', 'Account approved successfully.'));
router.post('/:id/reject', (req, res) => setStatus(req, res, 'rejected', 'REJECT_USER', 'Account rejected.'));
router.post('/:id/verify', (req, res) => setStatus(req, res, 'active', 'VERIFY_USER', 'Account verified successfully.'));
router.post('/:id/suspend', (req, res) => setStatus(req, res, 'suspended', 'SUSPEND_USER', 'Account suspended.'));
router.post('/:id/archive', (req, res) => setStatus(req, res, 'archived', 'ARCHIVE_USER', 'User archived successfully.'));
router.post('/:id/restore', (req, res) => setStatus(req, res, 'active', 'RESTORE_USER', 'User restored successfully.'));

router.post('/:id/reset-password', async (req, res) => {
  try {
    const temp = req.body.password || 'Temp@12345';
    const password_hash = await bcrypt.hash(temp, 10);
    const result = await query(
      `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2 RETURNING id, full_name, email`,
      [password_hash, req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'User not found.' });
    await writeAudit({
      user: req.user,
      action: 'RESET_PASSWORD',
      target: result.rows[0].full_name,
      targetId: result.rows[0].id,
      result: 'success',
      ip: req.ip,
    });
    res.json({ message: 'Password reset successfully.', temporaryPassword: temp });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to reset password.' });
  }
});

router.post('/:id/change-role', async (req, res) => {
  try {
    const { role, operational_role } = req.body;
    if (!role) return res.status(400).json({ message: 'Role is required.' });
    const result = await query(
      `UPDATE users SET role = $1, operational_role = COALESCE($2, operational_role), updated_at = NOW()
       WHERE id = $3
       RETURNING id, system_id, email, full_name, role, operational_role, status`,
      [role, operational_role || null, req.params.id]
    );
    if (!result.rows.length) return res.status(404).json({ message: 'User not found.' });
    await writeAudit({
      user: req.user,
      action: 'CHANGE_ROLE',
      target: result.rows[0].full_name,
      targetId: result.rows[0].id,
      result: 'success',
      ip: req.ip,
      metadata: { role },
    });
    res.json({ user: result.rows[0], message: 'Role updated successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to change role.' });
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const existing = await query(`SELECT id, full_name, role FROM users WHERE id = $1`, [req.params.id]);
    if (!existing.rows.length) return res.status(404).json({ message: 'User not found.' });
    if (existing.rows[0].id === req.user.id) {
      return res.status(400).json({ message: 'You cannot delete your own administrator account.' });
    }
    await query(`DELETE FROM users WHERE id = $1`, [req.params.id]);
    await writeAudit({
      user: req.user,
      action: 'DELETE_USER',
      target: existing.rows[0].full_name,
      targetId: existing.rows[0].id,
      result: 'warning',
      ip: req.ip,
    });
    res.json({ message: 'Account permanently deleted.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete user.' });
  }
});

export default router;
