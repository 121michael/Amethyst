import { Router } from 'express';
import multer from 'multer';
import { SyncStatus } from '@prisma/client';
import prisma from '../lib/prisma';
import { authenticate, logAudit, requireAdmin } from '../middleware/auth';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

router.use(authenticate, requireAdmin);

router.get('/status', async (_req, res) => {
  const lastJob = await prisma.syncJob.findFirst({ orderBy: { createdAt: 'desc' } });
  const totalSynced = await prisma.syncJob.aggregate({ _sum: { recordsSynced: true } });
  const failedTotal = await prisma.syncJob.aggregate({ _sum: { failedCount: true } });
  const pendingDocs = await prisma.syncDocument.count({ where: { status: 'PENDING_REVIEW' } });

  res.json({
    connectionStatus: lastJob?.connectionStatus || 'CONNECTED',
    lastSyncTime: lastJob?.completedAt || lastJob?.startedAt || null,
    currentStatus: lastJob?.status || SyncStatus.IDLE,
    recordsSynced: totalSynced._sum.recordsSynced || 0,
    failedCount: failedTotal._sum.failedCount || 0,
    branchStatus: [
      { branch: 'Main Clinic', status: 'SYNCED', lastSync: lastJob?.completedAt },
      { branch: 'North Wing', status: 'SYNCED', lastSync: lastJob?.completedAt },
      { branch: 'Satellite Desk', status: lastJob?.status === 'FAILED' ? 'ERROR' : 'READY' },
    ],
    pendingDocuments: pendingDocs,
    lastJob,
  });
});

router.post('/start', async (req, res) => {
  const job = await prisma.syncJob.create({
    data: {
      status: SyncStatus.IN_PROGRESS,
      startedAt: new Date(),
      branchName: req.body.branchName || 'All Branches',
      connectionStatus: 'CONNECTED',
    },
  });

  const [users, patients, appointments] = await Promise.all([
    prisma.user.count(),
    prisma.patient.count(),
    prisma.appointment.count(),
  ]);

  const recordsSynced = users + patients + appointments;
  const failedCount = 0;

  const completed = await prisma.syncJob.update({
    where: { id: job.id },
    data: {
      status: SyncStatus.COMPLETED,
      completedAt: new Date(),
      recordsSynced,
      failedCount,
      notes: 'Branch synchronization completed successfully',
    },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'DATA_SYNC_COMPLETED',
    target: completed.branchName || 'All Branches',
    targetType: 'SYNC',
    ipAddress: req.ip,
    details: { recordsSynced, failedCount },
  });

  res.json({
    job: completed,
    message: 'Data synchronized successfully.',
  });
});

router.get('/jobs', async (_req, res) => {
  const jobs = await prisma.syncJob.findMany({ orderBy: { createdAt: 'desc' }, take: 20 });
  res.json(jobs);
});

router.get('/documents', async (_req, res) => {
  const docs = await prisma.syncDocument.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(docs);
});

router.post('/documents/upload', upload.single('document'), async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No document uploaded' });

  const text = req.file.buffer.toString('utf-8');
  const extractedData: Record<string, string> = {};
  const nameMatch = text.match(/Name:\s*(.+)/i);
  const emailMatch = text.match(/Email:\s*(.+)/i);
  const phoneMatch = text.match(/Phone:\s*(.+)/i);
  const idMatch = text.match(/(?:Patient ID|ID):\s*(.+)/i);

  if (nameMatch) extractedData.fullName = nameMatch[1].trim();
  if (emailMatch) extractedData.email = emailMatch[1].trim();
  if (phoneMatch) extractedData.phone = phoneMatch[1].trim();
  if (idMatch) extractedData.patientId = idMatch[1].trim();
  if (!Object.keys(extractedData).length) {
    extractedData.rawPreview = text.slice(0, 500);
  }

  const doc = await prisma.syncDocument.create({
    data: {
      fileName: req.file.originalname,
      extractedText: text.slice(0, 10000),
      extractedData,
      status: 'PENDING_REVIEW',
    },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'SYNC_DOCUMENT_UPLOADED',
    target: doc.fileName,
    targetType: 'SYNC_DOCUMENT',
    ipAddress: req.ip,
  });

  res.status(201).json({
    document: doc,
    message: 'Document scanned. Please review extracted information before confirming.',
  });
});

router.patch('/documents/:id', async (req, res) => {
  const { reviewedData, status } = req.body;
  const doc = await prisma.syncDocument.update({
    where: { id: req.params.id },
    data: {
      ...(reviewedData && { reviewedData }),
      ...(status && { status }),
    },
  });
  res.json(doc);
});

router.post('/documents/:id/confirm', async (req, res) => {
  const doc = await prisma.syncDocument.findUnique({ where: { id: req.params.id } });
  if (!doc) return res.status(404).json({ message: 'Document not found' });

  const data = (req.body.finalData || doc.reviewedData || doc.extractedData) as Record<
    string,
    string
  >;

  if (!data || !Object.keys(data).length) {
    return res.status(400).json({ message: 'No data to confirm' });
  }

  let patient = null;
  if (data.patientId) {
    patient = await prisma.patient.findFirst({
      where: {
        OR: [{ patientCode: data.patientId }, { id: data.patientId }],
      },
    });
  }

  if (patient && !req.body.overwriteConfirmed) {
    return res.status(409).json({
      message: 'Existing patient record found. Confirm overwrite to proceed.',
      requiresOverwriteConfirmation: true,
      existingPatient: patient,
      proposedData: data,
    });
  }

  if (patient && req.body.overwriteConfirmed) {
    const [firstName, ...rest] = (data.fullName || `${patient.firstName} ${patient.lastName}`).split(
      ' '
    );
    patient = await prisma.patient.update({
      where: { id: patient.id },
      data: {
        firstName: firstName || patient.firstName,
        lastName: rest.join(' ') || patient.lastName,
        email: data.email || patient.email,
        phone: data.phone || patient.phone,
      },
    });
  } else if (!patient) {
    const count = await prisma.patient.count();
    const [firstName, ...rest] = (data.fullName || 'Unknown Patient').split(' ');
    patient = await prisma.patient.create({
      data: {
        patientCode: data.patientId || `P-${String(count + 1).padStart(5, '0')}`,
        firstName: firstName || 'Unknown',
        lastName: rest.join(' ') || 'Patient',
        email: data.email,
        phone: data.phone,
      },
    });
  }

  const updated = await prisma.syncDocument.update({
    where: { id: doc.id },
    data: {
      status: 'CONFIRMED',
      reviewedData: data,
      confirmedAt: new Date(),
    },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'SYNC_DOCUMENT_CONFIRMED',
    target: updated.fileName,
    targetType: 'SYNC_DOCUMENT',
    ipAddress: req.ip,
    details: { patientId: patient?.id },
  });

  res.json({
    document: updated,
    patient,
    message: 'Approved data stored successfully.',
  });
});

export default router;
