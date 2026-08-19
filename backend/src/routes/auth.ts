import { Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { AccountStatus, Role } from '@prisma/client';
import prisma from '../lib/prisma';
import { authenticate, logAudit } from '../middleware/auth';

const router = Router();

function signToken(user: {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
}) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
    },
    process.env.JWT_SECRET!,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
}

router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (!user) {
    await logAudit({
      action: 'LOGIN_FAILED',
      target: email,
      targetType: 'USER',
      result: 'FAILED',
      ipAddress: req.ip,
      details: { reason: 'User not found' },
    });
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'LOGIN_FAILED',
      target: user.email,
      targetType: 'USER',
      result: 'FAILED',
      ipAddress: req.ip,
      details: { reason: 'Invalid password' },
    });
    return res.status(401).json({ message: 'Invalid email or password' });
  }

  if (user.status === AccountStatus.PENDING) {
    await logAudit({
      actorId: user.id,
      actorRole: user.role,
      action: 'LOGIN_BLOCKED',
      target: user.email,
      result: 'BLOCKED',
      ipAddress: req.ip,
      details: { reason: 'Account pending approval' },
    });
    return res.status(403).json({
      message: 'Your account is pending administrator approval',
    });
  }

  if (user.status === AccountStatus.REJECTED) {
    return res.status(403).json({ message: 'Your registration was rejected. Contact the administrator.' });
  }

  if (user.status === AccountStatus.SUSPENDED) {
    return res.status(403).json({ message: 'Your account has been suspended' });
  }

  if (user.status === AccountStatus.ARCHIVED) {
    return res.status(403).json({ message: 'Your account has been archived' });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  await logAudit({
    actorId: user.id,
    actorRole: user.role,
    action: 'LOGIN_SUCCESS',
    target: user.email,
    targetType: 'USER',
    result: 'SUCCESS',
    ipAddress: req.ip,
  });

  const token = signToken(user);
  const redirectPath =
    user.role === Role.ADMINISTRATOR
      ? '/admin/dashboard'
      : user.role === Role.DENTIST
        ? '/dentist/dashboard'
        : user.role === Role.DENTAL_STAFF
          ? '/staff/dashboard'
          : '/patient/dashboard';

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
      status: user.status,
      systemId: user.systemId,
      avatarInitials: user.avatarInitials,
    },
    redirectPath,
  });
});

router.post('/register', async (req, res) => {
  const { email, password, firstName, lastName, phone, role } = req.body;
  if (!email || !password || !firstName || !lastName || !role) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  const allowedRoles: Role[] = [Role.DENTIST, Role.DENTAL_STAFF, Role.PATIENT];
  if (!allowedRoles.includes(role)) {
    return res.status(400).json({ message: 'Invalid role for self-registration' });
  }

  const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
  if (existing) {
    return res.status(409).json({ message: 'An account with this email already exists' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const count = await prisma.user.count();
  const prefix =
    role === Role.DENTIST ? 'DNT' : role === Role.DENTAL_STAFF ? 'STF' : 'PAT';

  const user = await prisma.user.create({
    data: {
      email: email.toLowerCase(),
      passwordHash,
      firstName,
      lastName,
      phone,
      role,
      status: AccountStatus.PENDING,
      systemId: `${prefix}-${String(count + 1).padStart(5, '0')}`,
      avatarInitials: `${firstName[0]}${lastName[0]}`.toUpperCase(),
      operationalRole:
        role === Role.DENTIST
          ? 'Clinic Dentist'
          : role === Role.DENTAL_STAFF
            ? 'Clinic Staff'
            : 'Patient',
    },
  });

  await logAudit({
    actorId: user.id,
    actorRole: user.role,
    action: 'REGISTRATION_SUBMITTED',
    target: user.email,
    targetType: 'USER',
    result: 'SUCCESS',
    ipAddress: req.ip,
  });

  res.status(201).json({
    message: 'Registration submitted. Awaiting administrator approval.',
    userId: user.id,
  });
});

router.get('/me', authenticate, async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.id },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      role: true,
      status: true,
      systemId: true,
      avatarInitials: true,
      operationalRole: true,
      lastLoginAt: true,
    },
  });
  if (!user) return res.status(404).json({ message: 'User not found' });
  res.json(user);
});

router.post('/logout', authenticate, async (req, res) => {
  await logAudit({
    actorId: req.user!.id,
    actorRole: req.user!.role,
    action: 'LOGOUT',
    target: req.user!.email,
    result: 'SUCCESS',
    ipAddress: req.ip,
  });
  res.json({ message: 'Logged out successfully' });
});

export default router;
