import jwt from 'jsonwebtoken';
import { query } from '../db/pool.js';

export function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, email: user.email, full_name: user.full_name },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '24h' }
  );
}

export async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const result = await query(
      `SELECT id, system_id, email, full_name, phone, role, operational_role, status, avatar_initials
       FROM users WHERE id = $1`,
      [payload.id]
    );
    if (!result.rows.length) {
      return res.status(401).json({ message: 'Invalid session.' });
    }
    const user = result.rows[0];
    if (user.status !== 'active') {
      return res.status(403).json({ message: 'Account is not active. Awaiting verification or suspended.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
}

export function requireRoles(...roles) {
  const normalized = roles.map((r) => r.toLowerCase());
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Authentication required.' });
    const role = String(req.user.role).toLowerCase();
    const aliases = role === 'admin' ? 'administrator' : role;
    if (!normalized.includes(aliases) && !normalized.includes(role)) {
      return res.status(403).json({ message: 'Insufficient permissions for this resource.' });
    }
    next();
  };
}

export const requireAdmin = requireRoles('administrator', 'admin');
