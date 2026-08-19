const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../db/connection');
const { logAudit } = require('../services/auditService');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

function dashboardForRole(role) {
  const r = (role || '').toLowerCase();
  if (r === 'administrator' || r === 'admin') return '/admin/dashboard';
  if (r === 'dentist') return '/dentist/dashboard';
  if (r === 'staff') return '/staff/dashboard';
  return '/patient/dashboard';
}

router.post('/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(email.trim());
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    logAudit({
      user: null,
      action: 'LOGIN_FAILED',
      target: email,
      result: 'failed',
      details: 'Invalid credentials',
      ip: req.ip,
    });
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  if (user.status === 'pending' || !user.verified) {
    logAudit({
      user,
      action: 'LOGIN_BLOCKED',
      target: user.email,
      result: 'blocked',
      details: 'Unverified account attempted login',
      ip: req.ip,
    });
    return res.status(403).json({ message: 'Your account is pending administrator verification.' });
  }

  if (['suspended', 'rejected', 'archived'].includes(user.status)) {
    logAudit({
      user,
      action: 'LOGIN_BLOCKED',
      target: user.email,
      result: 'blocked',
      details: `Account status: ${user.status}`,
      ip: req.ip,
    });
    return res.status(403).json({ message: `Account is ${user.status}. Contact an administrator.` });
  }

  db.prepare(`UPDATE users SET last_login = datetime('now') WHERE id = ?`).run(user.id);

  const token = jwt.sign(
    { userId: user.id, role: user.role, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
  );

  logAudit({
    user,
    action: 'LOGIN',
    target: 'Auth Console',
    result: 'success',
    details: 'Authenticated session created',
    ip: req.ip,
  });

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      fullName: user.full_name,
      role: user.role,
      systemId: user.system_id,
      avatarInitials: user.avatar_initials,
      operationalRole: user.operational_role,
    },
    redirectTo: dashboardForRole(user.role),
  });
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

router.post('/logout', authenticate, (req, res) => {
  logAudit({
    user: req.user,
    action: 'LOGOUT',
    target: 'Auth Console',
    result: 'success',
    ip: req.ip,
  });
  res.json({ message: 'Logged out successfully' });
});

module.exports = router;
