import { Router } from 'express';
import { AppointmentStatus } from '@prisma/client';
import prisma from '../lib/prisma';
import { authenticate, logAudit, requireAdmin } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/', async (_req, res) => {
  const [schedules, appointments, clinicSettings, dentists, staff] = await Promise.all([
    prisma.schedule.findMany({
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      include: {
        dentist: { include: { user: true } },
        staff: { include: { user: true } },
      },
    }),
    prisma.appointment.findMany({
      where: {
        scheduledAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        status: { notIn: [AppointmentStatus.CANCELLED] },
      },
      orderBy: { scheduledAt: 'asc' },
      include: {
        patient: true,
        dentist: { include: { user: true } },
      },
      take: 50,
    }),
    prisma.clinicSettings.findFirst(),
    prisma.dentist.findMany({ include: { user: true } }),
    prisma.staff.findMany({ include: { user: true } }),
  ]);

  res.json({
    schedules,
    appointments,
    clinicHours: {
      openTime: clinicSettings?.openTime || '08:00',
      closeTime: clinicSettings?.closeTime || '18:00',
      daysOpen: clinicSettings?.daysOpen || '1,2,3,4,5,6',
    },
    dentists,
    staff,
  });
});

router.post('/', async (req, res) => {
  const {
    title,
    scheduleType,
    dentistId,
    staffId,
    dayOfWeek,
    startTime,
    endTime,
    specificDate,
    isAvailable = true,
    notes,
  } = req.body;

  if (!title || !scheduleType || !startTime || !endTime) {
    return res.status(400).json({ message: 'Missing required schedule fields' });
  }

  // Conflict check for dentist schedules
  if (dentistId && specificDate) {
    const dayStart = new Date(specificDate);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(specificDate);
    dayEnd.setHours(23, 59, 59, 999);

    const conflicts = await prisma.appointment.findMany({
      where: {
        dentistId,
        scheduledAt: { gte: dayStart, lte: dayEnd },
        status: { notIn: [AppointmentStatus.CANCELLED, AppointmentStatus.NO_SHOW] },
      },
    });

    if (!isAvailable && conflicts.length > 0) {
      return res.status(409).json({
        message: 'Cannot block time with existing appointments',
        conflicts,
      });
    }
  }

  const schedule = await prisma.schedule.create({
    data: {
      title,
      scheduleType,
      dentistId,
      staffId,
      userId: req.user!.id,
      dayOfWeek,
      startTime,
      endTime,
      specificDate: specificDate ? new Date(specificDate) : null,
      isAvailable,
      notes,
    },
    include: {
      dentist: { include: { user: true } },
      staff: { include: { user: true } },
    },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'SCHEDULE_CREATED',
    target: schedule.title,
    targetType: 'SCHEDULE',
    ipAddress: req.ip,
  });

  res.status(201).json(schedule);
});

router.patch('/:id', async (req, res) => {
  const data = { ...req.body };
  if (data.specificDate) data.specificDate = new Date(data.specificDate);
  delete data.id;

  const schedule = await prisma.schedule.update({
    where: { id: req.params.id },
    data,
    include: {
      dentist: { include: { user: true } },
      staff: { include: { user: true } },
    },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'SCHEDULE_UPDATED',
    target: schedule.title,
    targetType: 'SCHEDULE',
    ipAddress: req.ip,
  });

  res.json(schedule);
});

router.delete('/:id', async (req, res) => {
  const schedule = await prisma.schedule.delete({ where: { id: req.params.id } });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'SCHEDULE_DELETED',
    target: schedule.title,
    targetType: 'SCHEDULE',
    result: 'WARNING',
    ipAddress: req.ip,
  });

  res.json({ message: 'Schedule removed' });
});

router.put('/clinic-hours', async (req, res) => {
  const { openTime, closeTime, daysOpen } = req.body;
  let settings = await prisma.clinicSettings.findFirst();
  if (!settings) {
    settings = await prisma.clinicSettings.create({
      data: { openTime, closeTime, daysOpen },
    });
  } else {
    settings = await prisma.clinicSettings.update({
      where: { id: settings.id },
      data: { openTime, closeTime, daysOpen },
    });
  }

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'CLINIC_HOURS_UPDATED',
    target: 'Clinic Hours',
    targetType: 'SETTINGS',
    ipAddress: req.ip,
    details: { openTime, closeTime, daysOpen },
  });

  res.json(settings);
});

export default router;
