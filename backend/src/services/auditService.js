const { v4: uuidv4 } = require('uuid');
const db = require('../db/connection');

function logAudit({ user, action, target, result = 'success', details = '', ip = '', sessionId = '' }) {
  db.prepare(`
    INSERT INTO audit_logs (id, user_id, user_name, role, action, target, ip_address, session_id, result, details)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    uuidv4(),
    user?.id || null,
    user?.full_name || 'System',
    user?.role || 'system',
    action,
    target || null,
    ip || null,
    sessionId || null,
    result,
    details
  );
}

module.exports = { logAudit };
