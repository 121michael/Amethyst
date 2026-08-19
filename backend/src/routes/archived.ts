import { Router } from 'express';
import { AccountStatus, RecordType } from '@prisma/client';
import prisma from '../lib/prisma';
import { authenticate, logAudit, requireAdmin } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/', async (_req, res) => {
  const records = await prisma.archivedRecord.findMany({
    where: { status: 'ARCHIVED' },
    orderBy: { archivedAt: 'desc' },
    include: {
      archivedBy: {
        select: { firstName: true, lastName: true, email: true },
      },
    },
  });
  res.json(records);
});

router.post('/:id/restore', async (req, res) => {
  const record = await prisma.archivedRecord.findUnique({ where: { id: req.params.id } });
  if (!record) return res.status(404).json({ message: 'Archived record not found' });

  if (record.recordType === RecordType.USER) {
    await prisma.user.update({
      where: { id: record.recordId },
      data: { status: AccountStatus.ACTIVE, archivedAt: null, archivedById: null },
    });
  } else if (record.recordType === RecordType.PATIENT) {
    await prisma.patient.update({
      where: { id: record.recordId },
      data: { recordStatus: AccountStatus.ACTIVE, archivedAt: null },
    });
  }

  const updated = await prisma.archivedRecord.update({
    where: { id: record.id },
    data: { status: 'RESTORED', restoredAt: new Date() },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'RECORD_RESTORED',
    target: record.name,
    targetType: record.recordType,
    ipAddress: req.ip,
  });

  res.json(updated);
});

router.get('/:id', async (req, res) => {
  const record = await prisma.archivedRecord.findUnique({
    where: { id: req.params.id },
    include: {
      archivedBy: { select: { firstName: true, lastName: true, email: true } },
    },
  });
  if (!record) return res.status(404).json({ message: 'Record not found' });
  res.json(record);
});

router.delete('/:id', async (req, res) => {
  const record = await prisma.archivedRecord.findUnique({ where: { id: req.params.id } });
  if (!record) return res.status(404).json({ message: 'Record not found' });

  // Permanently delete the underlying entity if still archived
  if (record.status === 'ARCHIVED') {
    if (record.recordType === RecordType.USER) {
      await prisma.dentist.deleteMany({ where: { userId: record.recordId } });
      await prisma.staff.deleteMany({ where: { userId: record.recordId } });
      await prisma.patient.deleteMany({ where: { userId: record.recordId } });
      await prisma.user.deleteMany({ where: { id: record.recordId } });
    } else if (record.recordType === RecordType.PATIENT) {
      await prisma.queueEntry.deleteMany({ where: { patientId: record.recordId } });
      await prisma.billing.deleteMany({ where: { patientId: record.recordId } });
      await prisma.treatment.deleteMany({ where: { patientId: record.recordId } });
      await prisma.appointment.deleteMany({ where: { patientId: record.recordId } });
      await prisma.patient.deleteMany({ where: { id: record.recordId } });
    }
  }

  await prisma.archivedRecord.delete({ where: { id: record.id } });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'RECORD_PERMANENTLY_DELETED',
    target: record.name,
    targetType: record.recordType,
    result: 'WARNING',
    ipAddress: req.ip,
  });

  res.json({ message: 'Record permanently deleted' });
});

export default router;
