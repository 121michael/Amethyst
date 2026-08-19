const express = require('express');
const db = require('../db/connection');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { logAudit } = require('../services/auditService');

const router = express.Router();
router.use(authenticate, requireAdmin);

router.get('/', (req, res) => {
  const settings = db.prepare('SELECT * FROM ai_settings ORDER BY setting_name').all().map((s) => ({
    id: s.id,
    key: s.setting_key,
    name: s.setting_name,
    description: s.description,
    enabled: !!s.enabled,
    config: s.config_json ? JSON.parse(s.config_json) : {},
    updatedAt: s.updated_at,
    updatedBy: s.updated_by,
  }));
  res.json({ settings });
});

router.patch('/:id', (req, res) => {
  const setting = db.prepare('SELECT * FROM ai_settings WHERE id = ? OR setting_key = ?').get(req.params.id, req.params.id);
  if (!setting) return res.status(404).json({ message: 'AI setting not found' });

  const { enabled, config } = req.body;
  if (typeof enabled === 'undefined' && !config) {
    return res.status(400).json({ message: 'No changes provided' });
  }

  db.prepare(`
    UPDATE ai_settings SET
      enabled = COALESCE(?, enabled),
      config_json = COALESCE(?, config_json),
      updated_at = datetime('now'),
      updated_by = ?
    WHERE id = ?
  `).run(
    typeof enabled === 'boolean' ? (enabled ? 1 : 0) : null,
    config ? JSON.stringify(config) : null,
    req.user.id,
    setting.id
  );

  logAudit({
    user: req.user,
    action: 'AI_SETTINGS_UPDATE',
    target: setting.setting_key,
    result: 'warning',
    details: `enabled=${typeof enabled === 'boolean' ? enabled : setting.enabled}`,
    ip: req.ip,
  });

  const updated = db.prepare('SELECT * FROM ai_settings WHERE id = ?').get(setting.id);
  res.json({
    setting: {
      id: updated.id,
      key: updated.setting_key,
      name: updated.setting_name,
      description: updated.description,
      enabled: !!updated.enabled,
      config: updated.config_json ? JSON.parse(updated.config_json) : {},
      updatedAt: updated.updated_at,
    },
    message: 'AI settings updated successfully.',
  });
});

module.exports = router;
