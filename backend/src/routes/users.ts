import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { AccountStatus, RecordType, Role } from '@prisma/client';
import prisma from '../lib/prisma';
import { authenticate, logAudit, requireAdmin } from '../middleware/auth';

const router = Router();

router.use(authenticate, requireAdmin);

router.get('/', async (req, res) => {
  const role = req.query.role as string | undefined;
  const status = req.query.status as string | undefined;

  const where: Record<string, unknown> = {};
  if (role) where.role = role;
  if (status) where.status = status;

  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      role: true,
      operationalRole: true,
      status: true,
      systemId: true,
      avatarInitials: true,
      lastLoginAt: true,
      createdAt: true,
      archivedAt: true,
      dentistProfile: true,
      staffProfile: true,
      patientProfile: true,
    },
  });

  res.json(users);
});

router.get('/pending', async (_req, res) => {
  const pending = await prisma.user.findMany({
    where: { status: AccountStatus.PENDING },
    orderBy: { createdAt: 'desc' },
  });
  res.json(pending);
});

router.get('/:id', async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.params.id },
    include: {
      dentistProfile: true,
      staffProfile: true,
      patientProfile: true,
    },
  });
  if (!user) return res.status(404).json({ message: 'User not found' });
  const { passwordHash, ...safe } = user;
  res.json(safe);
});

router.post('/', async (req, res) => {
  const {
    email,
    password,
    firstName,
    lastName,
    phone,
    role,
    operationalRole,
    status = AccountStatus.ACTIVE,
  } = req.body;

  if (!email || !password || !firstName || !lastName || !role) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) return res.status(409).json({ message: 'Email already in use' });

  const passwordHash = await bcrypt.hash(password, 10);
  const count = await prisma.user.count();
  const prefix =
    role === Role.ADMINISTRATOR
      ? 'ADM'
      : role === Role.DENTIST
        ? 'DNT'
        : role === Role.DENTAL_STAFF
          ? 'STF'
          : 'PAT';

  const user = await prisma.user.create({
    data: {
      email: email.toLowerCase(),
      passwordHash,
      firstName,
      lastName,
      phone,
      role,
      operationalRole: operationalRole || role,
      status,
      systemId: `${prefix}-${String(count + 1).padStart(5, '0')}`,
      avatarInitials: `${firstName[0]}${lastName[0]}`.toUpperCase(),
    },
  });

  if (role === Role.DENTIST) {
    await prisma.dentist.create({
      data: {
        userId: user.id,
        dentistCode: `DR-${String(count + 1).padStart(4, '0')}`,
        specialization: req.body.specialization || 'General Dentistry',
        status: AccountStatus.ACTIVE,
      },
    });
  } else if (role === Role.DENTAL_STAFF) {
    await prisma.staff.create({
      data: {
        userId: user.id,
        staffCode: `SF-${String(count + 1).padStart(4, '0')}`,
        department: req.body.department || 'Front Desk',
        position: operationalRole || 'Clinic Staff',
        status: AccountStatus.ACTIVE,
      },
    });
  } else if (role === Role.PATIENT) {
    await prisma.patient.create({
      data: {
        userId: user.id,
        patientCode: `P-${String(count + 1).padStart(5, '0')}`,
        firstName,
        lastName,
        email: email.toLowerCase(),
        phone,
        sex: req.body.sex,
        recordStatus: AccountStatus.ACTIVE,
      },
    });
  }

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'USER_PROVISIONED',
    target: user.email,
    targetType: 'USER',
    ipAddress: req.ip,
  });

  const { passwordHash: _, ...safe } = user;
  res.status(201).json(safe);
});

router.patch('/:id', async (req, res) => {
  const { firstName, lastName, phone, operationalRole, role, email } = req.body;
  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: {
      ...(firstName && { firstName }),
      ...(lastName && { lastName }),
      ...(phone !== undefined && { phone }),
      ...(operationalRole && { operationalRole }),
      ...(role && { role }),
      ...(email && { email: email.toLowerCase() }),
      ...(firstName && lastName && {
        avatarInitials: `${firstName[0]}${lastName[0]}`.toUpperCase(),
      }),
    },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'USER_UPDATED',
    target: user.email,
    targetType: 'USER',
    ipAddress: req.ip,
    details: req.body,
  });

  const { passwordHash, ...safe } = user;
  res.json(safe);
});

router.post('/:id/approve', async (req, res) => {
  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: { status: AccountStatus.ACTIVE },
  });

  if (user.role === Role.DENTIST) {
    const existing = await prisma.dentist.findUnique({ where: { userId: user.id } });
    if (!existing) {
      await prisma.dentist.create({
        data: {
          userId: user.id,
          dentistCode: `DR-${user.systemId.slice(-4)}`,
          specialization: 'General Dentistry',
          status: AccountStatus.ACTIVE,
        },
      });
    }
  } else if (user.role === Role.DENTAL_STAFF) {
    const existing = await prisma.staff.findUnique({ where: { userId: user.id } });
    if (!existing) {
      await prisma.staff.create({
        data: {
          userId: user.id,
          staffCode: `SF-${user.systemId.slice(-4)}`,
          department: 'Front Desk',
          position: user.operationalRole || 'Clinic Staff',
          status: AccountStatus.ACTIVE,
        },
      });
    }
  } else if (user.role === Role.PATIENT) {
    const existing = await prisma.patient.findUnique({ where: { userId: user.id } });
    if (!existing) {
      await prisma.patient.create({
        data: {
          userId: user.id,
          patientCode: `P-${user.systemId.slice(-5)}`,
          firstName: user.firstName,
          lastName: user.lastName,
          email: user.email,
          phone: user.phone,
          recordStatus: AccountStatus.ACTIVE,
        },
      });
    }
  }

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'USER_APPROVED',
    target: user.email,
    targetType: 'USER',
    ipAddress: req.ip,
  });

  const { passwordHash, ...safe } = user;
  res.json(safe);
});

router.post('/:id/reject', async (req, res) => {
  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: { status: AccountStatus.REJECTED },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'USER_REJECTED',
    target: user.email,
    targetType: 'USER',
    result: 'WARNING',
    ipAddress: req.ip,
  });

  const { passwordHash, ...safe } = user;
  res.json(safe);
});

router.post('/:id/suspend', async (req, res) => {
  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: { status: AccountStatus.SUSPENDED },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'USER_SUSPENDED',
    target: user.email,
    targetType: 'USER',
    result: 'WARNING',
    ipAddress: req.ip,
  });

  const { passwordHash, ...safe } = user;
  res.json(safe);
});

router.post('/:id/verify', async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!user) return res.status(404).json({ message: 'User not found' });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'USER_VERIFIED',
    target: user.email,
    targetType: 'USER',
    ipAddress: req.ip,
  });

  res.json({ message: 'Account verified', userId: user.id });
});

router.post('/:id/archive', async (req, res) => {
  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: {
      status: AccountStatus.ARCHIVED,
      archivedAt: new Date(),
      archivedById: req.user!.id,
    },
  });

  await prisma.archivedRecord.create({
    data: {
      recordId: user.id,
      name: `${user.firstName} ${user.lastName}`,
      recordType: RecordType.USER,
      originalData: {
        email: user.email,
        role: user.role,
        systemId: user.systemId,
        phone: user.phone,
      },
      archivedById: req.user!.id,
    },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'USER_ARCHIVED',
    target: user.email,
    targetType: 'USER',
    result: 'WARNING',
    ipAddress: req.ip,
  });

  const { passwordHash, ...safe } = user;
  res.json(safe);
});

router.post('/:id/restore', async (req, res) => {
  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: {
      status: AccountStatus.ACTIVE,
      archivedAt: null,
      archivedById: null,
    },
  });

  await prisma.archivedRecord.updateMany({
    where: { recordId: user.id, status: 'ARCHIVED' },
    data: { status: 'RESTORED', restoredAt: new Date() },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'USER_RESTORED',
    target: user.email,
    targetType: 'USER',
    ipAddress: req.ip,
  });

  const { passwordHash, ...safe } = user;
  res.json(safe);
});

router.post('/:id/reset-password', async (req, res) => {
  const { newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters' });
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: { passwordHash },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'PASSWORD_RESET',
    target: user.email,
    targetType: 'USER',
    result: 'WARNING',
    ipAddress: req.ip,
  });

  res.json({ message: 'Password reset successfully' });
});

router.post('/:id/change-role', async (req, res) => {
  const { role } = req.body;
  if (!Object.values(Role).includes(role)) {
    return res.status(400).json({ message: 'Invalid role' });
  }

  const user = await prisma.user.update({
    where: { id: req.params.id },
    data: { role },
  });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'ROLE_CHANGED',
    target: user.email,
    targetType: 'USER',
    result: 'WARNING',
    ipAddress: req.ip,
    details: { newRole: role },
  });

  const { passwordHash, ...safe } = user;
  res.json(safe);
});

router.get('/:id/activity', async (req, res) => {
  const logs = await prisma.auditLog.findMany({
    where: {
      OR: [{ actorId: req.params.id }, { target: { contains: req.params.id } }],
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
  res.json(logs);
});

router.delete('/:id', async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!user) return res.status(404).json({ message: 'User not found' });

  if (user.role === Role.ADMINISTRATOR && user.id === req.user!.id) {
    return res.status(400).json({ message: 'Cannot delete your own administrator account' });
  }

  await prisma.auditLog.deleteMany({ where: { actorId: user.id } });
  await prisma.archivedRecord.deleteMany({ where: { recordId: user.id } });
  await prisma.dentist.deleteMany({ where: { userId: user.id } });
  await prisma.staff.deleteMany({ where: { userId: user.id } });
  await prisma.patient.deleteMany({ where: { userId: user.id } });
  await prisma.user.delete({ where: { id: user.id } });

  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'USER_DELETED',
    target: user.email,
    targetType: 'USER',
    result: 'WARNING',
    ipAddress: req.ip,
  });

  res.json({ message: 'User permanently deleted' });
});

export default router;
