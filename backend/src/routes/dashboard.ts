import { Router } from 'express';
import { AccountStatus, AppointmentStatus, QueueStatus } from '@prisma/client';
import prisma from '../lib/prisma';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/stats', async (_req, res) => {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date();
  endOfDay.setHours(23, 59, 59, 999);

  const [
    totalUsers,
    activePatients,
    activeDentists,
    activeStaff,
    pendingApprovals,
    todayAppointments,
    queueWaiting,
    completedAppointments,
    archivedRecords,
    clinicSettings,
  ] = await Promise.all([
    prisma.user.count({ where: { status: { not: AccountStatus.ARCHIVED } } }),
    prisma.patient.count({ where: { recordStatus: AccountStatus.ACTIVE } }),
    prisma.dentist.count({ where: { status: AccountStatus.ACTIVE } }),
    prisma.staff.count({ where: { status: AccountStatus.ACTIVE } }),
    prisma.user.count({ where: { status: AccountStatus.PENDING } }),
    prisma.appointment.count({
      where: { scheduledAt: { gte: startOfDay, lte: endOfDay } },
    }),
    prisma.queueEntry.count({
      where: { status: { in: [QueueStatus.WAITING, QueueStatus.CALLED, QueueStatus.IN_TREATMENT] } },
    }),
    prisma.appointment.count({ where: { status: AppointmentStatus.COMPLETED } }),
    prisma.archivedRecord.count({ where: { status: 'ARCHIVED' } }),
    prisma.clinicSettings.findFirst(),
  ]);

  res.json({
    totalUsers,
    activePatients,
    activeDentists,
    activeStaff,
    pendingApprovals,
    todayAppointments,
    patientsInQueue: queueWaiting,
    completedAppointments,
    archivedRecords,
    systemStatus: clinicSettings?.systemStatus || 'ONLINE',
    liveChannels: clinicSettings?.liveChannels || 7,
    clinicName: clinicSettings?.clinicName || 'DentaSync Clinic',
  });
});

router.get('/system-status', async (_req, res) => {
  const settings = await prisma.clinicSettings.findFirst();
  res.json({
    status: settings?.systemStatus || 'ONLINE',
    liveChannels: settings?.liveChannels || 7,
    coreInfrastructure: 'ONLINE',
    message: 'Core Infrastructure Online',
    channelsMessage: `Active Operations Terminals: ${settings?.liveChannels || 7} Live Channels`,
    serverTime: new Date().toISOString(),
  });
});

export default router;
