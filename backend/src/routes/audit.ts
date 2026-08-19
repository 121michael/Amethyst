import { Router } from 'express';
import prisma from '../lib/prisma';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/', async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const result = req.query.result as string | undefined;
  const action = req.query.action as string | undefined;

  const logs = await prisma.auditLog.findMany({
    where: {
      ...(result && { result: result as 'SUCCESS' | 'WARNING' | 'FAILED' | 'BLOCKED' }),
      ...(action && { action: { contains: action, mode: 'insensitive' } }),
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      actor: {
        select: {
          firstName: true,
          lastName: true,
          email: true,
          role: true,
          systemId: true,
        },
      },
    },
  });

  res.json(logs);
});

router.get('/summary', async (_req, res) => {
  const since = new Date();
  since.setDate(since.getDate() - 7);

  const [total, failed, blocked, warnings, recentLogins] = await Promise.all([
    prisma.auditLog.count({ where: { createdAt: { gte: since } } }),
    prisma.auditLog.count({ where: { createdAt: { gte: since }, result: 'FAILED' } }),
    prisma.auditLog.count({ where: { createdAt: { gte: since }, result: 'BLOCKED' } }),
    prisma.auditLog.count({ where: { createdAt: { gte: since }, result: 'WARNING' } }),
    prisma.auditLog.count({
      where: { createdAt: { gte: since }, action: 'LOGIN_SUCCESS' },
    }),
  ]);

  res.json({
    periodDays: 7,
    total,
    failed,
    blocked,
    warnings,
    recentLogins,
  });
});

export default router;
