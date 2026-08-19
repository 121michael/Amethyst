const express = require('express');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const db = require('../db/connection');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { logAudit } = require('../services/auditService');

const router = express.Router();
router.use(authenticate, requireAdmin);

function mapUser(u) {
  return {
    id: u.id,
    email: u.email,
    fullName: u.full_name,
    phone: u.phone,
    role: u.role,
    operationalRole: u.operational_role,
    status: u.status,
    systemId: u.system_id,
    avatarInitials: u.avatar_initials,
    verified: !!u.verified,
    lastLogin: u.last_login,
    createdAt: u.created_at,
    updatedAt: u.updated_at,
  };
}

router.get('/', (req, res) => {
  const { role, status, q } = req.query;
  let sql = `SELECT * FROM users WHERE 1=1`;
  const params = [];
  if (role) {
    sql += ` AND role = ?`;
    params.push(role);
  }
  if (status) {
    sql += ` AND status = ?`;
    params.push(status);
  } else {
    sql += ` AND status != 'archived'`;
  }
  if (q) {
    sql += ` AND (full_name LIKE ? OR email LIKE ? OR system_id LIKE ? OR phone LIKE ?)`;
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  sql += ` ORDER BY created_at DESC`;
  const users = db.prepare(sql).all(...params).map(mapUser);
  res.json({ users });
});

router.get('/pending', (req, res) => {
  const users = db.prepare(`SELECT * FROM users WHERE status = 'pending' ORDER BY created_at DESC`).all().map(mapUser);
  res.json({ requests: users });
});

router.get('/:id', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  const activity = db.prepare(`SELECT * FROM audit_logs WHERE user_id = ? ORDER BY timestamp DESC LIMIT 50`).all(user.id);
  res.json({ user: mapUser(user), activity });
});

router.post('/', (req, res) => {
  const { email, password, fullName, phone, role, operationalRole } = req.body;
  if (!email || !password || !fullName || !role) {
    return res.status(400).json({ message: 'Missing required fields' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE email = ? COLLATE NOCASE').get(email);
  if (existing) return res.status(409).json({ message: 'Email already registered' });

  const id = uuidv4();
  const prefix = role === 'dentist' ? 'DEN' : role === 'staff' ? 'STF' : role === 'patient' ? 'PAT' : 'ADM';
  const count = db.prepare('SELECT COUNT(*) as c FROM users WHERE role = ?').get(role).c + 1;
  const systemId = `${prefix}-${String(count).padStart(3, '0')}`;
  const initials = fullName.split(' ').filter(Boolean).map((p) => p[0]).join('').slice(0, 2).toUpperCase();

  db.prepare(`
    INSERT INTO users (id, email, password_hash, full_name, phone, role, operational_role, status, system_id, avatar_initials, verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'operational', ?, ?, 1)
  `).run(id, email, bcrypt.hashSync(password, 10), fullName, phone || null, role, operationalRole || role, systemId, initials);

  if (role === 'dentist') {
    db.prepare('INSERT INTO dentists (id, user_id, dentist_code, specialization) VALUES (?, ?, ?, ?)').run(uuidv4(), id, systemId, req.body.specialization || 'General Dentistry');
  } else if (role === 'staff') {
    db.prepare('INSERT INTO staff (id, user_id, staff_code, department) VALUES (?, ?, ?, ?)').run(uuidv4(), id, systemId, req.body.department || 'Operations');
  } else if (role === 'patient') {
    const pCode = `P-${new Date().getFullYear()}-${String(count).padStart(3, '0')}`;
    db.prepare(`
      INSERT INTO patients (id, user_id, patient_code, full_name, email, phone, age, sex, record_status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active')
    `).run(uuidv4(), id, pCode, fullName, email, phone || null, req.body.age || null, req.body.sex || null);
  }

  logAudit({ user: req.user, action: 'USER_CREATE', target: fullName, result: 'success', ip: req.ip });
  const created = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
  res.status(201).json({ user: mapUser(created), message: 'Profile provisioned successfully.' });
});

router.patch('/:id', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });

  const { fullName, phone, operationalRole, role, email } = req.body;
  db.prepare(`
    UPDATE users SET
      full_name = COALESCE(?, full_name),
      phone = COALESCE(?, phone),
      operational_role = COALESCE(?, operational_role),
      role = COALESCE(?, role),
      email = COALESCE(?, email),
      updated_at = datetime('now')
    WHERE id = ?
  `).run(fullName || null, phone || null, operationalRole || null, role || null, email || null, user.id);

  if (role && role !== user.role) {
    logAudit({ user: req.user, action: 'ROLE_CHANGE', target: user.full_name, result: 'warning', details: `${user.role} → ${role}`, ip: req.ip });
  } else {
    logAudit({ user: req.user, action: 'USER_UPDATE', target: user.full_name, result: 'success', ip: req.ip });
  }

  const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  res.json({ user: mapUser(updated), message: 'Account updated successfully.' });
});

router.post('/:id/approve', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  db.prepare(`UPDATE users SET status = 'operational', verified = 1, updated_at = datetime('now') WHERE id = ?`).run(user.id);
  logAudit({ user: req.user, action: 'USER_APPROVE', target: user.full_name, result: 'success', ip: req.ip });
  res.json({ message: 'Account approved successfully.' });
});

router.post('/:id/reject', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  db.prepare(`UPDATE users SET status = 'rejected', verified = 0, updated_at = datetime('now') WHERE id = ?`).run(user.id);
  logAudit({ user: req.user, action: 'USER_REJECT', target: user.full_name, result: 'warning', ip: req.ip });
  res.json({ message: 'Account rejected. Login access prevented.' });
});

router.post('/:id/verify', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  db.prepare(`UPDATE users SET verified = 1, updated_at = datetime('now') WHERE id = ?`).run(user.id);
  logAudit({ user: req.user, action: 'USER_VERIFY', target: user.full_name, result: 'success', ip: req.ip });
  res.json({ message: 'Account verified successfully.' });
});

router.post('/:id/suspend', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  db.prepare(`UPDATE users SET status = 'suspended', updated_at = datetime('now') WHERE id = ?`).run(user.id);
  logAudit({ user: req.user, action: 'USER_SUSPEND', target: user.full_name, result: 'warning', ip: req.ip });
  res.json({ message: 'Account suspended successfully.' });
});

router.post('/:id/archive', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  db.prepare(`UPDATE users SET status = 'archived', archived_at = datetime('now'), archived_by = ?, updated_at = datetime('now') WHERE id = ?`).run(req.user.id, user.id);
  db.prepare(`
    INSERT INTO archived_records (id, record_id, record_type, name, archived_by, status, payload)
    VALUES (?, ?, 'user', ?, ?, 'archived', ?)
  `).run(uuidv4(), user.id, user.full_name, req.user.id, JSON.stringify({ email: user.email, role: user.role }));
  logAudit({ user: req.user, action: 'USER_ARCHIVE', target: user.full_name, result: 'warning', ip: req.ip });
  res.json({ message: 'User archived successfully.' });
});

router.post('/:id/restore', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  db.prepare(`UPDATE users SET status = 'operational', verified = 1, archived_at = NULL, archived_by = NULL, updated_at = datetime('now') WHERE id = ?`).run(user.id);
  db.prepare(`UPDATE archived_records SET status = 'restored' WHERE record_id = ? AND record_type = 'user'`).run(user.id);
  logAudit({ user: req.user, action: 'USER_RESTORE', target: user.full_name, result: 'success', ip: req.ip });
  res.json({ message: 'User restored successfully.' });
});

router.post('/:id/reset-password', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  const temp = req.body.password || 'Temp@12345';
  db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(bcrypt.hashSync(temp, 10), user.id);
  logAudit({ user: req.user, action: 'PASSWORD_RESET', target: user.full_name, result: 'warning', ip: req.ip });
  res.json({ message: 'Password reset successfully.', temporaryPassword: temp });
});

router.delete('/:id', (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!user) return res.status(404).json({ message: 'User not found' });
  if (user.id === req.user.id) return res.status(400).json({ message: 'Cannot delete your own administrator account' });
  db.prepare('DELETE FROM users WHERE id = ?').run(user.id);
  logAudit({ user: req.user, action: 'USER_DELETE', target: user.full_name, result: 'warning', ip: req.ip });
  res.json({ message: 'Account deleted successfully.' });
});

module.exports = router;
