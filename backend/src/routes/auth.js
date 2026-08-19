import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { query } from '../db/pool.js';
import { authenticate, signToken } from '../middleware/auth.js';
import { writeAudit } from '../middleware/audit.js';

const router = Router();

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const result = await query(
      `SELECT id, system_id, email, password_hash, full_name, phone, role, operational_role, status, avatar_initials
       FROM users WHERE LOWER(email) = LOWER($1)`,
      [email]
    );

    if (!result.rows.length) {
      await writeAudit({
        action: 'LOGIN_FAILED',
        target: email,
        result: 'failed',
        ip: req.ip,
        metadata: { reason: 'user_not_found' },
      });
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const user = result.rows[0];
    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      await writeAudit({
        user: { id: user.id, full_name: user.full_name, role: user.role },
        action: 'LOGIN_FAILED',
        target: email,
        result: 'failed',
        ip: req.ip,
        metadata: { reason: 'bad_password' },
      });
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (user.status === 'pending') {
      return res.status(403).json({ message: 'Account pending administrator approval.' });
    }
    if (user.status === 'rejected') {
      return res.status(403).json({ message: 'Registration was rejected. Contact the clinic administrator.' });
    }
    if (user.status === 'suspended') {
      return res.status(403).json({ message: 'Account suspended.' });
    }
    if (user.status === 'archived') {
      return res.status(403).json({ message: 'Account archived.' });
    }
    if (user.status !== 'active') {
      return res.status(403).json({ message: 'Account is not authorized to sign in.' });
    }

    await query(`UPDATE users SET last_login_at = NOW() WHERE id = $1`, [user.id]);
    const token = signToken(user);
    delete user.password_hash;

    await writeAudit({
      user,
      action: 'LOGIN',
      target: 'Auth',
      result: 'success',
      ip: req.ip,
    });

    const dashboardByRole = {
      administrator: '/admin/dashboard',
      dentist: '/dentist/dashboard',
      staff: '/staff/dashboard',
      patient: '/patient/dashboard',
    };

    res.json({
      token,
      user,
      redirectTo: dashboardByRole[user.role] || '/',
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Login failed.' });
  }
});

router.get('/me', authenticate, async (req, res) => {
  res.json({ user: req.user });
});

router.post('/logout', authenticate, async (req, res) => {
  await writeAudit({
    user: req.user,
    action: 'LOGOUT',
    target: 'Auth',
    result: 'success',
    ip: req.ip,
  });
  res.json({ message: 'Logged out.' });
});

export default router;
