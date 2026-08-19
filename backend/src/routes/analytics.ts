import { Router } from 'express';
import { AppointmentStatus } from '@prisma/client';
import prisma from '../lib/prisma';
import { authenticate, requireAdmin } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireAdmin);

function getDateRange(period: string, from?: string, to?: string) {
  const now = new Date();
  let start: Date;
  let end = new Date(now);

  switch (period) {
    case 'today':
      start = new Date(now);
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
      break;
    case 'week': {
      start = new Date(now);
      const day = start.getDay();
      start.setDate(start.getDate() - day);
      start.setHours(0, 0, 0, 0);
      break;
    }
    case 'month':
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case 'year':
      start = new Date(now.getFullYear(), 0, 1);
      break;
    case 'custom':
      start = from ? new Date(from) : new Date(now.getFullYear(), now.getMonth(), 1);
      end = to ? new Date(to) : now;
      end.setHours(23, 59, 59, 999);
      break;
    default:
      start = new Date(now.getFullYear(), now.getMonth(), 1);
  }

  return { start, end };
}

router.get('/', async (req, res) => {
  const period = (req.query.period as string) || 'month';
  const { start, end } = getDateRange(period, req.query.from as string, req.query.to as string);

  const appointments = await prisma.appointment.findMany({
    where: { scheduledAt: { gte: start, lte: end } },
  });

  const billings = await prisma.billing.findMany({
    where: { billedAt: { gte: start, lte: end } },
  });

  const ratings = await prisma.satisfactionRating.findMany({
    where: { createdAt: { gte: start, lte: end } },
  });

  const patients = await prisma.patient.findMany({
    where: { createdAt: { gte: start, lte: end } },
  });

  const queueEntries = await prisma.queueEntry.findMany({
    where: { checkedInAt: { gte: start, lte: end } },
  });

  const totalRevenue = billings.reduce((sum, b) => sum + Number(b.paidAmount || b.amount), 0);
  const avgSatisfaction =
    ratings.length > 0
      ? ratings.reduce((sum, r) => sum + r.score, 0) / ratings.length
      : 0;

  const completed = appointments.filter((a) => a.status === AppointmentStatus.COMPLETED).length;
  const cancelled = appointments.filter((a) => a.status === AppointmentStatus.CANCELLED).length;
  const noShow = appointments.filter((a) => a.status === AppointmentStatus.NO_SHOW).length;

  // Appointment trends by day
  const trendMap: Record<string, number> = {};
  appointments.forEach((a) => {
    const key = a.scheduledAt.toISOString().slice(0, 10);
    trendMap[key] = (trendMap[key] || 0) + 1;
  });
  const appointmentTrends = Object.entries(trendMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  // Patient volume by day
  const volumeMap: Record<string, number> = {};
  patients.forEach((p) => {
    const key = p.createdAt.toISOString().slice(0, 10);
    volumeMap[key] = (volumeMap[key] || 0) + 1;
  });
  const patientVolume = Object.entries(volumeMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, count]) => ({ date, count }));

  // Revenue trends
  const revenueMap: Record<string, number> = {};
  billings.forEach((b) => {
    const key = b.billedAt.toISOString().slice(0, 10);
    revenueMap[key] = (revenueMap[key] || 0) + Number(b.paidAmount || b.amount);
  });
  const revenueTrends = Object.entries(revenueMap)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, amount]) => ({ date, amount }));

  const statusBreakdown = [
    { name: 'Completed', value: completed },
    { name: 'Cancelled', value: cancelled },
    { name: 'No-Show', value: noShow },
    {
      name: 'Other',
      value: appointments.length - completed - cancelled - noShow,
    },
  ];

  const avgWait =
    queueEntries.filter((q) => q.estimatedWait != null).length > 0
      ? queueEntries
          .filter((q) => q.estimatedWait != null)
          .reduce((sum, q) => sum + (q.estimatedWait || 0), 0) /
        queueEntries.filter((q) => q.estimatedWait != null).length
      : 0;

  // Monthly activity (last 6 months)
  const monthlyActivity = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setMonth(d.getMonth() - i);
    const mStart = new Date(d.getFullYear(), d.getMonth(), 1);
    const mEnd = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59);
    const monthAppts = await prisma.appointment.count({
      where: { scheduledAt: { gte: mStart, lte: mEnd } },
    });
    monthlyActivity.push({
      month: mStart.toLocaleString('en-US', { month: 'short', year: 'numeric' }),
      appointments: monthAppts,
    });
  }

  res.json({
    summary: {
      totalRevenue,
      patientSatisfaction: Math.round(avgSatisfaction * 10) / 10,
      totalAppointments: appointments.length,
      completedAppointments: completed,
      cancelledAppointments: cancelled,
      noShowAppointments: noShow,
      patientGrowth: patients.length,
      queuePerformance: Math.round(avgWait),
      queueEntries: queueEntries.length,
    },
    charts: {
      appointmentTrends,
      patientVolume,
      revenueTrends,
      statusBreakdown,
      monthlyActivity,
      queuePerformance: queueEntries.slice(0, 20).map((q) => ({
        queueNumber: q.queueNumber,
        wait: q.estimatedWait || 0,
        status: q.status,
      })),
    },
    period: { start, end, label: period },
  });
});

router.get('/export', async (req, res) => {
  const period = (req.query.period as string) || 'month';
  const { start, end } = getDateRange(period, req.query.from as string, req.query.to as string);

  const appointments = await prisma.appointment.findMany({
    where: { scheduledAt: { gte: start, lte: end } },
    include: { patient: true, dentist: { include: { user: true } } },
  });

  const rows = [
    ['Appointment ID', 'Patient', 'Dentist', 'Scheduled At', 'Status', 'Fee'].join(','),
    ...appointments.map((a) =>
      [
        a.id,
        `"${a.patient.firstName} ${a.patient.lastName}"`,
        a.dentist
          ? `"${a.dentist.user.firstName} ${a.dentist.user.lastName}"`
          : '—',
        a.scheduledAt.toISOString(),
        a.status,
        a.fee ?? '',
      ].join(',')
    ),
  ];

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="dentasync-report-${period}.csv"`);
  res.send(rows.join('\n'));
});

export default router;
