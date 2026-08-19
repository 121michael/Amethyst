import { Router } from 'express';
import { query } from '../../db/pool.js';
import { writeAudit } from '../../middleware/audit.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const { q, result, limit = 100 } = req.query;
    const clauses = ['1=1'];
    const params = [];
    if (result) {
      params.push(result);
      clauses.push(`result = $${params.length}`);
    }
    if (q) {
      params.push(`%${q}%`);
      clauses.push(`(action ILIKE $${params.length} OR target ILIKE $${params.length} OR user_name ILIKE $${params.length})`);
    }
    params.push(Number(limit) || 100);

    const logs = await query(
      `SELECT * FROM audit_logs
       WHERE ${clauses.join(' AND ')}
       ORDER BY created_at DESC
       LIMIT $${params.length}`,
      params
    );

    const summary = await query(
      `SELECT
         COUNT(*) FILTER (WHERE created_at::date = CURRENT_DATE)::int AS today,
         COUNT(*) FILTER (WHERE result = 'failed' AND created_at >= NOW() - INTERVAL '7 days')::int AS failed_week,
         COUNT(*) FILTER (WHERE action ILIKE '%LOGIN%' AND result = 'failed' AND created_at >= NOW() - INTERVAL '24 hours')::int AS failed_logins_24h,
         COUNT(*) FILTER (WHERE action ILIKE '%ROLE%' AND created_at >= NOW() - INTERVAL '7 days')::int AS role_changes_week
       FROM audit_logs`
    );

    res.json({ logs: logs.rows, summary: summary.rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load audit logs.' });
  }
});

router.post('/run', async (req, res) => {
  try {
    const checks = await Promise.all([
      query(`SELECT COUNT(*)::int AS c FROM audit_logs WHERE action ILIKE '%LOGIN%' AND result = 'failed' AND created_at >= NOW() - INTERVAL '24 hours'`),
      query(`SELECT COUNT(*)::int AS c FROM users WHERE status = 'pending'`),
      query(`SELECT COUNT(*)::int AS c FROM users WHERE status = 'suspended'`),
      query(`SELECT COUNT(*)::int AS c FROM ai_settings WHERE updated_at >= NOW() - INTERVAL '7 days'`),
      query(`SELECT COUNT(*)::int AS c FROM sync_sessions WHERE status = 'failed' AND created_at >= NOW() - INTERVAL '7 days'`),
    ]);

    const report = {
      failedLogins24h: checks[0].rows[0].c,
      pendingAccounts: checks[1].rows[0].c,
      suspendedAccounts: checks[2].rows[0].c,
      aiConfigChanges7d: checks[3].rows[0].c,
      failedSyncs7d: checks[4].rows[0].c,
      overall: checks[0].rows[0].c > 10 ? 'warning' : 'healthy',
      ranAt: new Date().toISOString(),
    };

    await writeAudit({
      user: req.user,
      action: 'RUN_SECURITY_AUDIT',
      target: 'Security Audit',
      result: report.overall === 'healthy' ? 'success' : 'warning',
      ip: req.ip,
      metadata: report,
    });

    const logs = await query(
      `SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 100`
    );

    res.json({ report, logs: logs.rows, message: 'Security audit completed.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Security audit failed.' });
  }
});

export default router;
