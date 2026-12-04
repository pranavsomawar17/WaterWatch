import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { RoleName } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: RoleName;
  organizationId: string | null;
  preferredLanguage: string;
  sessionId: string;
  tokenId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

interface JwtPayload {
  sub: string;
  jti: string;
  role: RoleName;
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const authHeader = req.headers.authorization;
    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : null;

    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const decoded = jwt.verify(token, env.jwtSecret) as JwtPayload;
    const session = await prisma.userSession.findUnique({
      where: { tokenId: decoded.jti },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            fullName: true,
            role: true,
            organizationId: true,
            preferredLanguage: true,
            isActive: true,
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt < new Date() ||
      !session.user ||
      !session.user.isActive
    ) {
      res.status(401).json({ error: 'Session expired or invalid' });
      return;
    }

    req.user = {
      id: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
      role: session.user.role,
      organizationId: session.user.organizationId,
      preferredLanguage: session.user.preferredLanguage,
      sessionId: session.id,
      tokenId: session.tokenId,
    };

    next();
  } catch {
    res.status(401).json({ error: 'Invalid authentication token' });
  }
}

export function authorize(...allowedRoles: RoleName[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (allowedRoles.length > 0 && !allowedRoles.includes(req.user.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action' });
      return;
    }
    next();
  };
}

export function getScopedOrgId(
  req: Request,
  requestedOrgId?: string | null
): string | undefined {
  if (!req.user) return undefined;
  if (req.user.role === RoleName.SUPER_ADMIN) {
    return requestedOrgId || undefined;
  }
  return req.user.organizationId || undefined;
}

export function assertOrgAccess(
  req: Request,
  targetOrgId: string | null | undefined
): boolean {
  if (!req.user) return false;
  if (req.user.role === RoleName.SUPER_ADMIN) return true;
  return Boolean(req.user.organizationId && req.user.organizationId === targetOrgId);
}
