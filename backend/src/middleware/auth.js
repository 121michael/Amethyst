const jwt = require('jsonwebtoken');
const db = require('../db/connection');

function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required' });
  }
  try {
    const token = header.slice(7);
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = db.prepare('SELECT id, email, full_name, role, status, verified, system_id, avatar_initials, operational_role FROM users WHERE id = ?').get(payload.userId);
    if (!user) return res.status(401).json({ message: 'User not found' });
    if (user.status === 'suspended' || user.status === 'rejected' || user.status === 'archived') {
      return res.status(403).json({ message: 'Account is not permitted to access the system' });
    }
    if (!user.verified || user.status === 'pending') {
      return res.status(403).json({ message: 'Account pending verification. Access denied.' });
    }
    req.user = user;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ message: 'Authentication required' });
  const role = (req.user.role || '').toLowerCase();
  if (role !== 'administrator' && role !== 'admin') {
    return res.status(403).json({ message: 'Administrator access required' });
  }
  next();
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: 'Authentication required' });
    const role = (req.user.role || '').toLowerCase();
    const allowed = roles.map((r) => r.toLowerCase());
    if (!allowed.includes(role) && role !== 'administrator' && role !== 'admin') {
      return res.status(403).json({ message: 'Insufficient permissions' });
    }
    next();
  };
}

module.exports = { authenticate, requireAdmin, requireRoles };
