const express = require('express');
const db = require('../db/connection');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();
router.use(authenticate, requireAdmin);

router.get('/', (req, res) => {
  const { result, q, limit = 100 } = req.query;
  let sql = `SELECT * FROM audit_logs WHERE 1=1`;
  const params = [];
  if (result) {
    sql += ` AND result = ?`;
    params.push(result);
  }
  if (q) {
    sql += ` AND (action LIKE ? OR target LIKE ? OR user_name LIKE ? OR details LIKE ?)`;
    const like = `%${q}%`;
    params.push(like, like, like, like);
  }
  sql += ` ORDER BY timestamp DESC LIMIT ?`;
  params.push(Number(limit) || 100);

  const logs = db.prepare(sql).all(...params).map((l) => ({
    id: l.id,
    timestamp: l.timestamp,
    user: l.user_name,
    userId: l.user_id,
    role: l.role,
    action: l.action,
    target: l.target,
    ip: l.ip_address,
    sessionId: l.session_id,
    result: l.result,
    details: l.details,
  }));

  const summary = {
    total: db.prepare('SELECT COUNT(*) as c FROM audit_logs').get().c,
    failedLogins: db.prepare(`SELECT COUNT(*) as c FROM audit_logs WHERE action = 'LOGIN_FAILED'`).get().c,
    accountChanges: db.prepare(`SELECT COUNT(*) as c FROM audit_logs WHERE action LIKE 'USER_%' OR action = 'ROLE_CHANGE'`).get().c,
    aiChanges: db.prepare(`SELECT COUNT(*) as c FROM audit_logs WHERE action = 'AI_SETTINGS_UPDATE'`).get().c,
    syncEvents: db.prepare(`SELECT COUNT(*) as c FROM audit_logs WHERE action LIKE 'SYNC_%'`).get().c,
  };

  res.json({ logs, summary });
});

module.exports = router;
