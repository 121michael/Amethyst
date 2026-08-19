import { Router } from 'express';
import { AccountStatus, RecordType } from '@prisma/client';
import prisma from '../lib/prisma';
import { authenticate, logAudit, requireAdmin } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/', async (req, res) => {
  const q = (req.query.q as string) || '';
  const includeArchived = req.query.includeArchived === 'true';

  const patients = await prisma.patient.findMany({
    where: {
      ...(includeArchived ? {} : { recordStatus: { not: AccountStatus.ARCHIVED } }),
      ...(q
        ? {
            OR: [
              { firstName: { contains: q, mode: 'insensitive' } },
              { lastName: { contains: q, mode: 'insensitive' } },
              { patientCode: { contains: q, mode: 'insensitive' } },
              { phone: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    },
    orderBy: { updatedAt: 'desc' },
    include: {
      treatments: { orderBy: { performedAt: 'desc' }, take: 1 },
      appointments: { orderBy: { scheduledAt: 'desc' }, take: 5 },
    },
  });

  const mapped = patients.map((p) => {
    const age = p.dateOfBirth
      ? Math.floor((Date.now() - p.dateOfBirth.getTime()) / (365.25 * 24 * 60 * 60 * 1000))
      : null;
    return {
      ...p,
      age,
      lastTreatment: p.lastTreatment || p.treatments[0]?.procedureName || '—',
    };
  });

  res.json(mapped);
});

router.get('/:id', async (req, res) => {
  const patient = await prisma.patient.findUnique({
    where: { id: req.params.id },
    include: {
      treatments: { orderBy: { performedAt: 'desc' } },
      appointments: { orderBy: { scheduledAt: 'desc' }, include: { dentist: { include: { user: true } } } },
      billings: { orderBy: { billedAt: 'desc' } },
      queueEntries: { orderBy: { checkedInAt: 'desc' }, take: 10 },
      user: true,
    },
  });
  if (!patient) return res.status(404).json({ message: 'Patient not found' });
  res.json(patient);
});

router.post('/', async (req, res) => {
  const { firstName, lastName, email, phone, dateOfBirth, sex, address, allergies, medicalNotes } =
    req.body;
  if (!firstName || !lastName) {
    return res.status(400).json({ message: 'First and last name are required' });
  }

  const count = await prisma.patient.count();
  const patient = await prisma.patient.create({
    data: {
      patientCode: `P-${String(count + 1).padStart(5, '0')}`,
      firstName,
      lastName,
      email,
      phone,
      dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
      sex,
      address,
      allergies,
      medicalNotes,
      recordStatus: AccountStatus.ACTIVE,
    },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'PATIENT_CREATED',
    target: patient.patientCode,
    targetType: 'PATIENT',
    ipAddress: req.ip,
  });

  res.status(201).json(patient);
});

router.patch('/:id', async (req, res) => {
  const data = { ...req.body };
  if (data.dateOfBirth) data.dateOfBirth = new Date(data.dateOfBirth);
  delete data.id;
  delete data.patientCode;
  delete data.createdAt;

  const patient = await prisma.patient.update({
    where: { id: req.params.id },
    data,
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'PATIENT_UPDATED',
    target: patient.patientCode,
    targetType: 'PATIENT',
    ipAddress: req.ip,
  });

  res.json(patient);
});

router.post('/:id/archive', async (req, res) => {
  const patient = await prisma.patient.update({
    where: { id: req.params.id },
    data: { recordStatus: AccountStatus.ARCHIVED, archivedAt: new Date() },
  });

  await prisma.archivedRecord.create({
    data: {
      recordId: patient.id,
      name: `${patient.firstName} ${patient.lastName}`,
      recordType: RecordType.PATIENT,
      originalData: patient as object,
      archivedById: req.user!.id,
    },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'PATIENT_ARCHIVED',
    target: patient.patientCode,
    targetType: 'PATIENT',
    result: 'WARNING',
    ipAddress: req.ip,
  });

  res.json(patient);
});

router.post('/:id/restore', async (req, res) => {
  const patient = await prisma.patient.update({
    where: { id: req.params.id },
    data: { recordStatus: AccountStatus.ACTIVE, archivedAt: null },
  });

  await prisma.archivedRecord.updateMany({
    where: { recordId: patient.id, status: 'ARCHIVED' },
    data: { status: 'RESTORED', restoredAt: new Date() },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'PATIENT_RESTORED',
    target: patient.patientCode,
    targetType: 'PATIENT',
    ipAddress: req.ip,
  });

  res.json(patient);
});

router.delete('/:id', async (req, res) => {
  const patient = await prisma.patient.findUnique({ where: { id: req.params.id } });
  if (!patient) return res.status(404).json({ message: 'Patient not found' });

  await prisma.queueEntry.deleteMany({ where: { patientId: patient.id } });
  await prisma.billing.deleteMany({ where: { patientId: patient.id } });
  await prisma.treatment.deleteMany({ where: { patientId: patient.id } });
  await prisma.appointment.deleteMany({ where: { patientId: patient.id } });
  await prisma.patient.delete({ where: { id: patient.id } });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'PATIENT_DELETED',
    target: patient.patientCode,
    targetType: 'PATIENT',
    result: 'WARNING',
    ipAddress: req.ip,
  });

  res.json({ message: 'Patient record permanently deleted' });
});

export default router;
