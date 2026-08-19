import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { Role } from '@prisma/client';
import prisma from '../lib/prisma';

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  firstName: string;
  lastName: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function authenticate(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const token = header.slice(7);
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as AuthUser;
    req.user = payload;
    next();
  } catch {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

export function requireRoles(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'Insufficient permissions for this resource' });
    }
    next();
  };
}

export const requireAdmin = requireRoles(Role.ADMINISTRATOR);

export async function logAudit(params: {
  actorId?: string;
  actorRole?: Role;
  action: string;
  target?: string;
  targetType?: string;
  result?: 'SUCCESS' | 'WARNING' | 'FAILED' | 'BLOCKED';
  ipAddress?: string;
  sessionInfo?: string;
  details?: unknown;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        actorId: params.actorId,
        actorRole: params.actorRole,
        action: params.action,
        target: params.target,
        targetType: params.targetType,
        result: params.result || 'SUCCESS',
        ipAddress: params.ipAddress,
        sessionInfo: params.sessionInfo,
        details: params.details as object | undefined,
      },
    });
  } catch (err) {
    console.error('Failed to write audit log', err);
  }
}
