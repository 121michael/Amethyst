import { query } from '../db/pool.js';

export async function writeAudit({
  user,
  action,
  target,
  targetId = null,
  result = 'success',
  ip,
  sessionId,
  metadata = {},
}) {
  try {
    await query(
      `INSERT INTO audit_logs (user_id, user_name, user_role, action, target, target_id, ip_address, session_id, result, metadata)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        user?.id || null,
        user?.full_name || 'System',
        user?.role || 'system',
        action,
        target,
        targetId,
        ip || null,
        sessionId || null,
        result,
        JSON.stringify(metadata),
      ]
    );
  } catch (err) {
    console.error('Failed to write audit log', err.message);
  }
}

export function auditMiddleware(action, targetResolver) {
  return async (req, res, next) => {
    const originalJson = res.json.bind(res);
    res.json = async (body) => {
      if (res.statusCode < 400) {
        await writeAudit({
          user: req.user,
          action,
          target: typeof targetResolver === 'function' ? targetResolver(req, body) : targetResolver || action,
          targetId: req.params.id || body?.id || null,
          result: 'success',
          ip: req.ip,
          sessionId: req.headers['x-session-id'],
          metadata: { method: req.method, path: req.originalUrl },
        });
      }
      return originalJson(body);
    };
    next();
  };
}
