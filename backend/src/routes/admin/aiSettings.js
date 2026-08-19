import { Router } from 'express';
import { query } from '../../db/pool.js';
import { writeAudit } from '../../middleware/audit.js';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const result = await query(
      `SELECT id, key, label, description, enabled, config, updated_at,
              (SELECT full_name FROM users WHERE id = ai_settings.updated_by) AS updated_by_name
       FROM ai_settings
       ORDER BY id`
    );
    res.json({ settings: result.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to load AI settings.' });
  }
});

router.patch('/:key', async (req, res) => {
  try {
    const { enabled, config } = req.body;
    const existing = await query(`SELECT * FROM ai_settings WHERE key = $1`, [req.params.key]);
    if (!existing.rows.length) return res.status(404).json({ message: 'Setting not found.' });

    const result = await query(
      `UPDATE ai_settings
       SET enabled = COALESCE($1, enabled),
           config = COALESCE($2, config),
           updated_by = $3,
           updated_at = NOW()
       WHERE key = $4
       RETURNING *`,
      [
        enabled === undefined ? null : enabled,
        config ? JSON.stringify(config) : null,
        req.user.id,
        req.params.key,
      ]
    );

    await writeAudit({
      user: req.user,
      action: 'UPDATE_AI_SETTING',
      target: result.rows[0].label,
      targetId: null,
      result: 'success',
      ip: req.ip,
      metadata: { key: req.params.key, enabled: result.rows[0].enabled },
    });

    res.json({ setting: result.rows[0], message: 'AI settings updated successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update AI setting.' });
  }
});

export default router;
