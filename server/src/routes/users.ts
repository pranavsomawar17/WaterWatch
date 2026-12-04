import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { assertOrgAccess, authenticate, authorize, getScopedOrgId } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { recordAuditLog } from '../utils/audit.js';

export const usersRouter = Router();

const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  fullName: z.string().min(2).max(120),
  phone: z.string().max(30).optional().nullable(),
  preferredLanguage: z.enum(['en', 'hi', 'mr']).default('en'),
  role: z.nativeEnum(RoleName),
  organizationId: z.string().uuid().optional().nullable(),
});

const updateUserSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  phone: z.string().max(30).optional().nullable(),
  preferredLanguage: z.enum(['en', 'hi', 'mr']).optional(),
  role: z.nativeEnum(RoleName).optional(),
  organizationId: z.string().uuid().optional().nullable(),
  isActive: z.boolean().optional(),
  newPassword: z.string().min(8).max(128).optional(),
});

usersRouter.get('/roles', authenticate, async (_req, res, next) => {
  try {
    const roles = await prisma.role.findMany({ orderBy: { name: 'asc' } });
    res.json({ roles });
  } catch (err) {
    next(err);
  }
});

usersRouter.get(
  '/',
  authenticate,
  authorize(
    RoleName.SUPER_ADMIN,
    RoleName.ORG_ADMIN,
    RoleName.COMMITTEE_MEMBER,
    RoleName.INSPECTOR
  ),
  async (req, res, next) => {
    try {
      const orgId = getScopedOrgId(req, req.query.organizationId as string | undefined);
      const roleFilter = req.query.role as RoleName | undefined;
      const activeOnly = req.query.activeOnly === 'true';

      const users = await prisma.user.findMany({
        where: {
          ...(orgId ? { organizationId: orgId } : {}),
          ...(roleFilter ? { role: roleFilter } : {}),
          ...(activeOnly ? { isActive: true } : {}),
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          preferredLanguage: true,
          role: true,
          organizationId: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
          organization: { select: { id: true, name: true, code: true } },
          roleRef: { select: { displayName: true } },
        },
        orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }],
      });

      res.json({ users });
    } catch (err) {
      next(err);
    }
  }
);

usersRouter.post(
  '/',
  authenticate,
  authorize(RoleName.SUPER_ADMIN, RoleName.ORG_ADMIN),
  async (req, res, next) => {
    try {
      const data = createUserSchema.parse(req.body);

      if (req.user!.role !== RoleName.SUPER_ADMIN) {
        if (data.role === RoleName.SUPER_ADMIN) {
          throw new HttpError(403, 'Organization Administrators cannot create Super Administrators');
        }
        data.organizationId = req.user!.organizationId;
      }

      if (data.role !== RoleName.SUPER_ADMIN && !data.organizationId) {
        throw new HttpError(400, 'Organization is required for non-super-admin users');
      }

      const roleRecord = await prisma.role.findUnique({ where: { name: data.role } });
      if (!roleRecord) throw new HttpError(400, 'Invalid role');

      const passwordHash = await bcrypt.hash(data.password, 10);

      const user = await prisma.user.create({
        data: {
          email: data.email.trim().toLowerCase(),
          passwordHash,
          fullName: data.fullName,
          phone: data.phone ?? null,
          preferredLanguage: data.preferredLanguage,
          roleId: roleRecord.id,
          role: data.role,
          organizationId: data.organizationId ?? null,
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          preferredLanguage: true,
          role: true,
          organizationId: true,
          isActive: true,
          createdAt: true,
          organization: { select: { id: true, name: true, code: true } },
        },
      });

      await recordAuditLog({
        userId: req.user!.id,
        organizationId: user.organizationId,
        action: 'USER_CREATED',
        entityType: 'USER',
        entityId: user.id,
        details: { email: user.email, role: user.role },
        ipAddress: req.ip,
      });

      res.status(201).json({ user });
    } catch (err) {
      next(err);
    }
  }
);

usersRouter.patch(
  '/:id',
  authenticate,
  authorize(RoleName.SUPER_ADMIN, RoleName.ORG_ADMIN),
  async (req, res, next) => {
    try {
      const target = await prisma.user.findUnique({ where: { id: String(req.params.id) } });
      if (!target) throw new HttpError(404, 'User not found');

      if (!assertOrgAccess(req, target.organizationId)) {
        throw new HttpError(403, 'Access denied to this user');
      }

      const data = updateUserSchema.parse(req.body);
      if (req.user!.role !== RoleName.SUPER_ADMIN) {
        if (target.role === RoleName.SUPER_ADMIN || data.role === RoleName.SUPER_ADMIN) {
          throw new HttpError(403, 'Cannot modify Super Administrator accounts');
        }
        delete data.organizationId;
      }

      if (target.id === req.user!.id && data.isActive === false) {
        throw new HttpError(400, 'You cannot deactivate your own active account');
      }

      let roleIdUpdate: string | undefined;
      if (data.role) {
        const roleRecord = await prisma.role.findUnique({ where: { name: data.role } });
        if (!roleRecord) throw new HttpError(400, 'Invalid role');
        roleIdUpdate = roleRecord.id;
      }

      const passwordHash = data.newPassword
        ? await bcrypt.hash(data.newPassword, 10)
        : undefined;

      const updated = await prisma.user.update({
        where: { id: target.id },
        data: {
          ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
          ...(data.phone !== undefined ? { phone: data.phone } : {}),
          ...(data.preferredLanguage !== undefined
            ? { preferredLanguage: data.preferredLanguage }
            : {}),
          ...(data.role !== undefined ? { role: data.role, roleId: roleIdUpdate } : {}),
          ...(data.organizationId !== undefined
            ? { organizationId: data.organizationId }
            : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
          ...(passwordHash ? { passwordHash } : {}),
        },
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          preferredLanguage: true,
          role: true,
          organizationId: true,
          isActive: true,
          lastLoginAt: true,
          organization: { select: { id: true, name: true, code: true } },
        },
      });

      if (data.isActive === false || passwordHash) {
        await prisma.userSession.updateMany({
          where: { userId: target.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await recordAuditLog({
        userId: req.user!.id,
        organizationId: updated.organizationId,
        action: 'USER_UPDATED',
        entityType: 'USER',
        entityId: updated.id,
        details: {
          isActive: updated.isActive,
          role: updated.role,
          passwordResetByAdmin: Boolean(passwordHash),
        },
        ipAddress: req.ip,
      });

      res.json({ user: updated });
    } catch (err) {
      next(err);
    }
  }
);
