import { Router } from 'express';
import {
  Prisma,
  RoleName,
  WaterSourceStatus,
  WaterSourceType,
} from '@prisma/client';
import QRCode from 'qrcode';
import { z } from 'zod';
import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import {
  assertOrgAccess,
  authenticate,
  authorize,
  getScopedOrgId,
} from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { recordAuditLog } from '../utils/audit.js';
import { generateNextSourceCode } from '../utils/codes.js';
import {
  createUploader,
  toSignedUrl,
  verifyAndCleanupUploadedFiles,
} from '../utils/upload.js';

export const sourcesRouter = Router();
const uploadSourcePhotos = createUploader('sources');

const sourceBodySchema = z.object({
  name: z.string().min(2).max(160),
  type: z.nativeEnum(WaterSourceType),
  description: z.string().min(2).max(2000),
  address: z.string().min(2).max(255),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  installationDate: z.string().optional().nullable(),
  status: z.nativeEnum(WaterSourceStatus).default(WaterSourceStatus.OPERATIONAL),
  communityId: z.string().uuid().optional().nullable(),
  communityName: z.string().min(1).max(120).optional(),
  organizationId: z.string().uuid().optional(),
  notes: z.string().max(2000).optional().nullable(),
  lastInspectionDate: z.string().optional().nullable(),
  nextInspectionDate: z.string().optional().nullable(),
});

const OPEN_ISSUE_STATUSES = ['REPORTED', 'CONFIRMED', 'ASSIGNED', 'REPAIR_IN_PROGRESS'] as const;

function buildQrUrl(sourceCode: string, originHeader?: string): string {
  const base = originHeader || env.appOrigin;
  return `${base.replace(/\/$/, '')}/source/${sourceCode}`;
}

function serializeSource<
  T extends {
    photos?: Array<{
      id: string;
      filePath: string;
      originalName: string;
      mimeType: string;
      sizeBytes: number;
      caption: string | null;
      createdAt: Date;
    }>;
  },
>(source: T, openIssueCount = 0) {
  return {
    ...source,
    openIssueCount,
    photos: (source.photos ?? []).map((p) => ({
      ...p,
      url: toSignedUrl(p.filePath),
    })),
  };
}

sourcesRouter.get('/', authenticate, async (req, res, next) => {
  try {
    const scopedOrgId = getScopedOrgId(
      req,
      req.query.organizationId as string | undefined
    );
    const search = (req.query.search as string | undefined)?.trim();
    const type = req.query.type as WaterSourceType | undefined;
    const status = req.query.status as WaterSourceStatus | undefined;
    const communityId = req.query.communityId as string | undefined;
    const area = (req.query.area as string | undefined)?.trim();
    const needsInspection = req.query.needsInspection === 'true';
    const hasOpenIssue = req.query.hasOpenIssue === 'true';
    const includeArchived = req.query.includeArchived === 'true';
    const fetchAll = req.query.all === 'true';
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 20)));

    const now = new Date();
    const where: Prisma.WaterSourceWhereInput = {
      ...(scopedOrgId ? { organizationId: scopedOrgId } : {}),
      ...(includeArchived ? {} : { isArchived: false }),
      ...(type ? { type } : {}),
      ...(status ? { status } : {}),
      ...(communityId ? { communityId } : {}),
      ...(area
        ? {
            OR: [
              { communityName: { contains: area, mode: 'insensitive' } },
              { address: { contains: area, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { sourceCode: { contains: search, mode: 'insensitive' } },
              { address: { contains: search, mode: 'insensitive' } },
              { communityName: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(needsInspection
        ? {
            OR: [
              { status: WaterSourceStatus.NEEDS_INSPECTION },
              { nextInspectionDate: { lte: now } },
              { nextInspectionDate: null, lastInspectionDate: null },
            ],
          }
        : {}),
      ...(hasOpenIssue
        ? {
            issues: {
              some: {
                status: { in: [...OPEN_ISSUE_STATUSES] },
              },
            },
          }
        : {}),
    };

    const [total, rows] = await Promise.all([
      prisma.waterSource.count({ where }),
      prisma.waterSource.findMany({
        where,
        include: {
          community: { select: { id: true, name: true, nameHi: true, nameMr: true } },
          organization: { select: { id: true, name: true, code: true } },
          photos: { orderBy: { createdAt: 'desc' }, take: 3 },
          _count: {
            select: {
              issues: {
                where: { status: { in: [...OPEN_ISSUE_STATUSES] } },
              },
              inspections: true,
            },
          },
        },
        orderBy: [{ updatedAt: 'desc' }, { sourceCode: 'asc' }],
        ...(fetchAll ? {} : { skip: (page - 1) * pageSize, take: pageSize }),
      }),
    ]);

    const sources = rows.map((row) => {
      const { _count, ...rest } = row;
      return {
        ...serializeSource(rest, _count.issues),
        totalInspections: _count.inspections,
      };
    });

    res.json({
      sources,
      pagination: {
        total,
        page: fetchAll ? 1 : page,
        pageSize: fetchAll ? total : pageSize,
        totalPages: fetchAll ? 1 : Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (err) {
    next(err);
  }
});

sourcesRouter.get('/:idOrCode', authenticate, async (req, res, next) => {
  try {
    const idOrCode = String(req.params.idOrCode);
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      idOrCode
    );

    const source = await prisma.waterSource.findFirst({
      where: isUuid ? { id: idOrCode } : { sourceCode: idOrCode.toUpperCase() },
      include: {
        community: true,
        organization: true,
        createdBy: { select: { id: true, fullName: true, email: true } },
        photos: { orderBy: { createdAt: 'desc' } },
        issues: {
          orderBy: { reportedAt: 'desc' },
          include: {
            assignedTo: { select: { id: true, fullName: true } },
            photos: true,
          },
        },
        inspections: {
          orderBy: { scheduledDate: 'desc' },
          include: {
            inspector: { select: { id: true, fullName: true } },
            photos: true,
          },
        },
        repairAssignments: {
          orderBy: { assignedAt: 'desc' },
          include: {
            assignedWorker: { select: { id: true, fullName: true } },
            records: {
              include: { photos: true },
            },
          },
        },
      },
    });

    if (!source) throw new HttpError(404, 'Water source not found');
    if (!assertOrgAccess(req, source.organizationId)) {
      throw new HttpError(403, 'Access denied to this water source');
    }

    const openIssueCount = source.issues.filter((i) =>
      (OPEN_ISSUE_STATUSES as readonly string[]).includes(i.status)
    ).length;

    const qrPngDataUrl = await QRCode.toDataURL(source.qrUrl, {
      width: 320,
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    });

    res.json({
      source: {
        ...serializeSource(source, openIssueCount),
        issues: source.issues.map((iss) => ({
          ...iss,
          photos: iss.photos.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
        })),
        inspections: source.inspections.map((ins) => ({
          ...ins,
          photos: ins.photos.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
        })),
        repairAssignments: source.repairAssignments.map((rep) => ({
          ...rep,
          records: rep.records.map((rec) => ({
            ...rec,
            photos: rec.photos.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
          })),
        })),
        qrPngDataUrl,
      },
    });
  } catch (err) {
    next(err);
  }
});

sourcesRouter.get('/:id/qr', authenticate, async (req, res, next) => {
  try {
    const source = await prisma.waterSource.findUnique({
      where: { id: String(req.params.id) },
      include: {
        community: { select: { name: true, nameHi: true, nameMr: true } },
        organization: { select: { name: true } },
      },
    });
    if (!source) throw new HttpError(404, 'Water source not found');
    if (!assertOrgAccess(req, source.organizationId)) {
      throw new HttpError(403, 'Access denied');
    }

    const qrUrl = buildQrUrl(
      source.sourceCode,
      typeof req.query.origin === 'string' ? req.query.origin : undefined
    );

    const [pngDataUrl, svg] = await Promise.all([
      QRCode.toDataURL(qrUrl, { width: 420, margin: 2 }),
      QRCode.toString(qrUrl, { type: 'svg', margin: 2 }),
    ]);

    res.json({
      sourceCode: source.sourceCode,
      name: source.name,
      type: source.type,
      communityName: source.communityName,
      community: source.community,
      organizationName: source.organization.name,
      qrUrl,
      pngDataUrl,
      svg,
    });
  } catch (err) {
    next(err);
  }
});

sourcesRouter.post(
  '/',
  authenticate,
  authorize(
    RoleName.SUPER_ADMIN,
    RoleName.ORG_ADMIN,
    RoleName.COMMITTEE_MEMBER,
    RoleName.INSPECTOR
  ),
  uploadSourcePhotos.array('photos', 5),
  async (req, res, next) => {
    try {
      const files = verifyAndCleanupUploadedFiles(
        req.files as Express.Multer.File[] | undefined,
        'sources'
      );
      const data = sourceBodySchema.parse(req.body);

      const targetOrgId =
        req.user!.role === RoleName.SUPER_ADMIN
          ? data.organizationId || req.user!.organizationId
          : req.user!.organizationId;

      if (!targetOrgId) {
        throw new HttpError(400, 'Organization is required');
      }

      let resolvedCommunityName = data.communityName || data.address;
      if (data.communityId) {
        const comm = await prisma.community.findUnique({
          where: { id: data.communityId },
        });
        if (!comm || comm.organizationId !== targetOrgId) {
          throw new HttpError(400, 'Invalid community for this organization');
        }
        resolvedCommunityName = comm.name;
      }

      const source = await prisma.$transaction(async (tx) => {
        const sourceCode = await generateNextSourceCode(tx);
        const qrUrl = buildQrUrl(sourceCode, req.headers.origin);

        return tx.waterSource.create({
          data: {
            sourceCode,
            name: data.name,
            type: data.type,
            description: data.description,
            address: data.address,
            latitude: data.latitude,
            longitude: data.longitude,
            installationDate: data.installationDate
              ? new Date(data.installationDate)
              : null,
            status: data.status,
            communityId: data.communityId ?? null,
            communityName: resolvedCommunityName,
            organizationId: targetOrgId,
            notes: data.notes ?? null,
            qrToken: sourceCode,
            qrUrl,
            lastInspectionDate: data.lastInspectionDate
              ? new Date(data.lastInspectionDate)
              : null,
            nextInspectionDate: data.nextInspectionDate
              ? new Date(data.nextInspectionDate)
              : null,
            createdById: req.user!.id,
            photos: {
              create: files.map((f) => ({
                filePath: f.relPath,
                originalName: f.originalName,
                mimeType: f.mimeType,
                sizeBytes: f.sizeBytes,
                uploadedById: req.user!.id,
              })),
            },
          },
          include: {
            photos: true,
            community: true,
            organization: { select: { id: true, name: true, code: true } },
          },
        });
      });

      await recordAuditLog({
        userId: req.user!.id,
        organizationId: source.organizationId,
        action: 'WATER_SOURCE_CREATED',
        entityType: 'WATER_SOURCE',
        entityId: source.id,
        details: { sourceCode: source.sourceCode, name: source.name },
        ipAddress: req.ip,
      });

      res.status(201).json({ source: serializeSource(source, 0) });
    } catch (err) {
      next(err);
    }
  }
);

sourcesRouter.patch(
  '/:id',
  authenticate,
  authorize(
    RoleName.SUPER_ADMIN,
    RoleName.ORG_ADMIN,
    RoleName.COMMITTEE_MEMBER,
    RoleName.INSPECTOR
  ),
  async (req, res, next) => {
    try {
      const existing = await prisma.waterSource.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!existing) throw new HttpError(404, 'Water source not found');
      if (!assertOrgAccess(req, existing.organizationId)) {
        throw new HttpError(403, 'Access denied');
      }

      const data = sourceBodySchema.partial().parse(req.body);
      let communityName = data.communityName;
      if (data.communityId) {
        const comm = await prisma.community.findUnique({
          where: { id: data.communityId },
        });
        if (!comm || comm.organizationId !== existing.organizationId) {
          throw new HttpError(400, 'Invalid community');
        }
        communityName = comm.name;
      }

      const updated = await prisma.waterSource.update({
        where: { id: existing.id },
        data: {
          ...(data.name !== undefined ? { name: data.name } : {}),
          ...(data.type !== undefined ? { type: data.type } : {}),
          ...(data.description !== undefined ? { description: data.description } : {}),
          ...(data.address !== undefined ? { address: data.address } : {}),
          ...(data.latitude !== undefined ? { latitude: data.latitude } : {}),
          ...(data.longitude !== undefined ? { longitude: data.longitude } : {}),
          ...(data.installationDate !== undefined
            ? {
                installationDate: data.installationDate
                  ? new Date(data.installationDate)
                  : null,
              }
            : {}),
          ...(data.status !== undefined ? { status: data.status } : {}),
          ...(data.communityId !== undefined ? { communityId: data.communityId } : {}),
          ...(communityName !== undefined ? { communityName } : {}),
          ...(data.notes !== undefined ? { notes: data.notes } : {}),
          ...(data.lastInspectionDate !== undefined
            ? {
                lastInspectionDate: data.lastInspectionDate
                  ? new Date(data.lastInspectionDate)
                  : null,
              }
            : {}),
          ...(data.nextInspectionDate !== undefined
            ? {
                nextInspectionDate: data.nextInspectionDate
                  ? new Date(data.nextInspectionDate)
                  : null,
              }
            : {}),
        },
        include: {
          photos: true,
          community: true,
          organization: { select: { id: true, name: true, code: true } },
        },
      });

      await recordAuditLog({
        userId: req.user!.id,
        organizationId: updated.organizationId,
        action: 'WATER_SOURCE_UPDATED',
        entityType: 'WATER_SOURCE',
        entityId: updated.id,
        details: { sourceCode: updated.sourceCode, status: updated.status },
        ipAddress: req.ip,
      });

      res.json({ source: serializeSource(updated) });
    } catch (err) {
      next(err);
    }
  }
);

sourcesRouter.post(
  '/:id/photos',
  authenticate,
  authorize(
    RoleName.SUPER_ADMIN,
    RoleName.ORG_ADMIN,
    RoleName.COMMITTEE_MEMBER,
    RoleName.INSPECTOR
  ),
  uploadSourcePhotos.array('photos', 5),
  async (req, res, next) => {
    try {
      const existing = await prisma.waterSource.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!existing) throw new HttpError(404, 'Water source not found');
      if (!assertOrgAccess(req, existing.organizationId)) {
        throw new HttpError(403, 'Access denied');
      }

      const files = verifyAndCleanupUploadedFiles(
        req.files as Express.Multer.File[] | undefined,
        'sources'
      );
      if (files.length === 0) {
        throw new HttpError(400, 'Please upload at least one image');
      }

      const created = await prisma.sourcePhoto.createManyAndReturn({
        data: files.map((f) => ({
          waterSourceId: existing.id,
          filePath: f.relPath,
          originalName: f.originalName,
          mimeType: f.mimeType,
          sizeBytes: f.sizeBytes,
          caption: typeof req.body.caption === 'string' ? req.body.caption : null,
          uploadedById: req.user!.id,
        })),
      });

      res.status(201).json({
        photos: created.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
      });
    } catch (err) {
      next(err);
    }
  }
);

sourcesRouter.post(
  '/:id/archive',
  authenticate,
  authorize(RoleName.SUPER_ADMIN, RoleName.ORG_ADMIN, RoleName.COMMITTEE_MEMBER),
  async (req, res, next) => {
    try {
      const existing = await prisma.waterSource.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!existing) throw new HttpError(404, 'Water source not found');
      if (!assertOrgAccess(req, existing.organizationId)) {
        throw new HttpError(403, 'Access denied');
      }

      const updated = await prisma.waterSource.update({
        where: { id: existing.id },
        data: { isArchived: true, archivedAt: new Date() },
      });

      await recordAuditLog({
        userId: req.user!.id,
        organizationId: updated.organizationId,
        action: 'WATER_SOURCE_ARCHIVED',
        entityType: 'WATER_SOURCE',
        entityId: updated.id,
        details: { sourceCode: updated.sourceCode },
        ipAddress: req.ip,
      });

      res.json({ source: updated });
    } catch (err) {
      next(err);
    }
  }
);

sourcesRouter.post(
  '/:id/restore',
  authenticate,
  authorize(RoleName.SUPER_ADMIN, RoleName.ORG_ADMIN),
  async (req, res, next) => {
    try {
      const existing = await prisma.waterSource.findUnique({
        where: { id: String(req.params.id) },
      });
      if (!existing) throw new HttpError(404, 'Water source not found');
      if (!assertOrgAccess(req, existing.organizationId)) {
        throw new HttpError(403, 'Access denied');
      }

      const updated = await prisma.waterSource.update({
        where: { id: existing.id },
        data: { isArchived: false, archivedAt: null },
      });

      await recordAuditLog({
        userId: req.user!.id,
        organizationId: updated.organizationId,
        action: 'WATER_SOURCE_RESTORED',
        entityType: 'WATER_SOURCE',
        entityId: updated.id,
        details: { sourceCode: updated.sourceCode },
        ipAddress: req.ip,
      });

      res.json({ source: updated });
    } catch (err) {
      next(err);
    }
  }
);
