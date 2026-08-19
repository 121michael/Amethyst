import { Router } from 'express';
import prisma from '../lib/prisma';
import { authenticate, logAudit, requireAdmin } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/', async (_req, res) => {
  const settings = await prisma.aISetting.findMany({ orderBy: { label: 'asc' } });
  res.json(settings);
});

router.patch('/:key', async (req, res) => {
  const { enabled, config, confirm } = req.body;

  if (confirm !== true) {
    return res.status(400).json({
      message: 'Confirmation required to change AI settings',
      requiresConfirmation: true,
    });
  }

  const existing = await prisma.aISetting.findUnique({ where: { key: req.params.key } });
  if (!existing) return res.status(404).json({ message: 'AI setting not found' });

  const setting = await prisma.aISetting.update({
    where: { key: req.params.key },
    data: {
      ...(typeof enabled === 'boolean' && { enabled }),
      ...(config !== undefined && { config }),
      updatedById: req.user!.id,
    },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'AI_SETTING_UPDATED',
    target: setting.key,
    targetType: 'AI_SETTING',
    result: 'WARNING',
    ipAddress: req.ip,
    details: { enabled: setting.enabled, previous: existing.enabled },
  });

  res.json({
    setting,
    message: 'AI settings updated successfully.',
  });
});

router.post('/bulk', async (req, res) => {
  const { updates, confirm } = req.body;
  if (confirm !== true) {
    return res.status(400).json({ message: 'Confirmation required', requiresConfirmation: true });
  }
  if (!Array.isArray(updates)) {
    return res.status(400).json({ message: 'updates must be an array' });
  }

  const results = [];
  for (const u of updates) {
    const setting = await prisma.aISetting.update({
      where: { key: u.key },
      data: {
        enabled: u.enabled,
        ...(u.config !== undefined && { config: u.config }),
        updatedById: req.user!.id,
      },
    });
    results.push(setting);
  }

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'AI_SETTINGS_BULK_UPDATED',
    target: 'AI Core',
    targetType: 'AI_SETTING',
    result: 'WARNING',
    ipAddress: req.ip,
    details: { count: results.length },
  });

  res.json({ settings: results, message: 'AI settings updated successfully.' });
});

export default router;
