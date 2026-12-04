import { Router } from 'express';
import { OrganizationType, RoleName } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { authenticate, authorize, getScopedOrgId } from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { recordAuditLog } from '../utils/audit.js';

export const organizationsRouter = Router();

const orgCreateSchema = z.object({
  name: z.string().min(2).max(160),
  code: z.string().min(2).max(32).regex(/^[A-Z0-9_-]+$/i),
  type: z.nativeEnum(OrganizationType).default(OrganizationType.GRAM_PANCHAYAT),
  district: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  contactEmail: z.string().email().optional().or(z.literal('')),
  contactPhone: z.string().max(30).optional(),
});

const orgUpdateSchema = orgCreateSchema.partial().extend({
  isActive: z.boolean().optional(),
});

const communitySchema = z.object({
  name: z.string().min(2).max(120),
  nameHi: z.string().max(120).optional().nullable(),
  nameMr: z.string().max(120).optional().nullable(),
  block: z.string().max(100).optional().nullable(),
  district: z.string().max(100).optional().nullable(),
  state: z.string().max(100).optional().nullable(),
  population: z.number().int().min(0).optional().nullable(),
  latitude: z.number().min(-90).max(90).optional().nullable(),
  longitude: z.number().min(-180).max(180).optional().nullable(),
  organizationId: z.string().uuid().optional(),
});

organizationsRouter.get('/', authenticate, async (req, res, next) => {
  try {
    const scopedOrgId = getScopedOrgId(req);
    const organizations = await prisma.organization.findMany({
      where: scopedOrgId ? { id: scopedOrgId } : undefined,
      include: {
        _count: {
          select: {
            users: true,
            waterSources: true,
            issues: true,
            communities: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });
    res.json({ organizations });
  } catch (err) {
    next(err);
  }
});

organizationsRouter.post(
  '/',
  authenticate,
  authorize(RoleName.SUPER_ADMIN),
  async (req, res, next) => {
    try {
      const data = orgCreateSchema.parse(req.body);
      const organization = await prisma.organization.create({
        data: {
          name: data.name,
          code: data.code.toUpperCase(),
          type: data.type,
          district: data.district || null,
          state: data.state || null,
          contactEmail: data.contactEmail || null,
          contactPhone: data.contactPhone || null,
        },
      });

      await recordAuditLog({
        userId: req.user!.id,
        organizationId: organization.id,
        action: 'ORGANIZATION_CREATED',
        entityType: 'ORGANIZATION',
        entityId: organization.id,
        details: { name: organization.name, code: organization.code },
        ipAddress: req.ip,
      });

      res.status(201).json({ organization });
    } catch (err) {
      next(err);
    }
  }
);

organizationsRouter.patch(
  '/:id',
  authenticate,
  authorize(RoleName.SUPER_ADMIN, RoleName.ORG_ADMIN),
  async (req, res, next) => {
    try {
      if (
        req.user!.role !== RoleName.SUPER_ADMIN &&
        req.user!.organizationId !== String(req.params.id)
      ) {
        throw new HttpError(403, 'Cannot update another organization');
      }
      const data = orgUpdateSchema.parse(req.body);
      if (req.user!.role !== RoleName.SUPER_ADMIN && data.isActive !== undefined) {
        throw new HttpError(403, 'Only Super Administrators can change organization active status');
      }

      const organization = await prisma.organization.update({
        where: { id: String(req.params.id) },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.type !== undefined ? { type: data.type } : {}),
          ...(data.district !== undefined ? { district: data.district || null } : {}),
          ...(data.state !== undefined ? { state: data.state || null } : {}),
          ...(data.contactEmail !== undefined
            ? { contactEmail: data.contactEmail || null }
            : {}),
          ...(data.contactPhone !== undefined
            ? { contactPhone: data.contactPhone || null }
            : {}),
          ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
        },
      });

      await recordAuditLog({
        userId: req.user!.id,
        organizationId: organization.id,
        action: 'ORGANIZATION_UPDATED',
        entityType: 'ORGANIZATION',
        entityId: organization.id,
        ipAddress: req.ip,
      });

      res.json({ organization });
    } catch (err) {
      next(err);
    }
  }
);

organizationsRouter.get('/communities/list', authenticate, async (req, res, next) => {
  try {
    const orgId = getScopedOrgId(req, req.query.organizationId as string | undefined);
    const communities = await prisma.community.findMany({
      where: orgId ? { organizationId: orgId } : undefined,
      include: {
        organization: { select: { id: true, name: true, code: true } },
        _count: { select: { waterSources: true } },
      },
      orderBy: { name: 'asc' },
    });
    res.json({ communities });
  } catch (err) {
    next(err);
  }
});

organizationsRouter.post(
  '/communities',
  authenticate,
  authorize(RoleName.SUPER_ADMIN, RoleName.ORG_ADMIN, RoleName.COMMITTEE_MEMBER),
  async (req, res, next) => {
    try {
      const data = communitySchema.parse(req.body);
      const targetOrgId =
        req.user!.role === RoleName.SUPER_ADMIN
          ? data.organizationId || req.user!.organizationId
          : req.user!.organizationId;

      if (!targetOrgId) {
        throw new HttpError(400, 'Organization is required for creating a community');
      }

      const community = await prisma.community.create({
        data: {
          name: data.name,
          nameHi: data.nameHi ?? null,
          nameMr: data.nameMr ?? null,
          block: data.block ?? null,
          district: data.district ?? null,
          state: data.state ?? null,
          population: data.population ?? null,
          latitude: data.latitude ?? null,
          longitude: data.longitude ?? null,
          organizationId: targetOrgId,
        },
      });

      res.status(201).json({ community });
    } catch (err) {
      next(err);
    }
  }
);

organizationsRouter.patch(
  '/communities/:communityId',
  authenticate,
  authorize(RoleName.SUPER_ADMIN, RoleName.ORG_ADMIN, RoleName.COMMITTEE_MEMBER),
  async (req, res, next) => {
    try {
      const existing = await prisma.community.findUnique({
        where: { id: String(req.params.communityId) },
      });
      if (!existing) throw new HttpError(404, 'Community not found');
      if (
        req.user!.role !== RoleName.SUPER_ADMIN &&
        existing.organizationId !== req.user!.organizationId
      ) {
        throw new HttpError(403, 'Access denied');
      }

      const data = communitySchema.partial().parse(req.body);
      const community = await prisma.community.update({
        where: { id: existing.id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.nameHi !== undefined ? { nameHi: data.nameHi } : {}),
          ...(data.nameMr !== undefined ? { nameMr: data.nameMr } : {}),
          ...(data.block !== undefined ? { block: data.block } : {}),
          ...(data.district !== undefined ? { district: data.district } : {}),
          ...(data.state !== undefined ? { state: data.state } : {}),
          ...(data.population !== undefined ? { population: data.population } : {}),
          ...(data.latitude !== undefined ? { latitude: data.latitude } : {}),
          ...(data.longitude !== undefined ? { longitude: data.longitude } : {}),
        },
      });

      res.json({ community });
    } catch (err) {
      next(err);
    }
  }
);
