import { Router } from 'express';
import {
  InspectionResult,
  InspectionStatus,
  NotificationType,
  Prisma,
  RoleName,
  WaterSourceStatus,
} from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import {
  assertOrgAccess,
  authenticate,
  authorize,
  getScopedOrgId,
} from '../middleware/auth.js';
import { HttpError } from '../middleware/errorHandler.js';
import { recordAuditLog } from '../utils/audit.js';
import { generateNextCode } from '../utils/codes.js';
import { notifyOrgStaff, notifyUser } from '../utils/notifications.js';
import {
  createUploader,
  toSignedUrl,
  verifyAndCleanupUploadedFiles,
} from '../utils/upload.js';

export const inspectionsRouter = Router();
const uploadInspectionPhotos = createUploader('inspections');

const scheduleInspectionSchema = z.object({
  waterSourceId: z.string().uuid(),
  inspectorId: z.string().uuid().optional().nullable(),
  scheduledDate: z.string(),
  observations: z.string().max(1500).optional().nullable(),
});

const completeInspectionSchema = z.object({
  result: z.nativeEnum(InspectionResult),
  sourceCondition: z.nativeEnum(WaterSourceStatus),
  observations: z.string().max(2000).optional().nullable(),
  nextInspectionDate: z.string().optional().nullable(),
  checklist: z.union([z.string(), z.record(z.unknown())]).optional().nullable(),
  clientMutationId: z.string().max(100).optional().nullable(),
  expectedUpdatedAt: z.string().optional(),
  forceOverwrite: z.coerce.boolean().optional(),
});

const offlineRecordSchema = completeInspectionSchema.extend({
  waterSourceId: z.string().uuid(),
  scheduledDate: z.string().optional(),
});

inspectionsRouter.get('/', authenticate, async (req, res, next) => {
  try {
    const scopedOrgId = getScopedOrgId(req, req.query.organizationId as string | undefined);
    const status = req.query.status as InspectionStatus | undefined;
    const waterSourceId = req.query.waterSourceId as string | undefined;
    const inspectorId = req.query.inspectorId as string | undefined;
    const overdue = req.query.overdue === 'true';
    const upcoming = req.query.upcoming === 'true';
    const from = req.query.from as string | undefined;
    const to = req.query.to as string | undefined;
    const now = new Date();

    const inspections = await prisma.inspection.findMany({
      where: {
        ...(scopedOrgId ? { organizationId: scopedOrgId } : {}),
        ...(status ? { status } : {}),
        ...(waterSourceId ? { waterSourceId } : {}),
        ...(inspectorId
          ? { inspectorId }
          : req.user!.role === RoleName.INSPECTOR && req.query.all !== 'true'
            ? { inspectorId: req.user!.id }
            : {}),
        ...(overdue
          ? {
              status: InspectionStatus.SCHEDULED,
              scheduledDate: { lt: now },
            }
          : {}),
        ...(upcoming
          ? {
              status: InspectionStatus.SCHEDULED,
              scheduledDate: { gte: now },
            }
          : {}),
        ...(from || to
          ? {
              scheduledDate: {
                ...(from ? { gte: new Date(from) } : {}),
                ...(to ? { lte: new Date(`${to}T23:59:59.999Z`) } : {}),
              },
            }
          : {}),
      },
      include: {
        waterSource: {
          select: {
            id: true,
            sourceCode: true,
            name: true,
            type: true,
            communityName: true,
            address: true,
            status: true,
            latitude: true,
            longitude: true,
          },
        },
        inspector: { select: { id: true, fullName: true, phone: true } },
        photos: true,
      },
      orderBy: [{ scheduledDate: 'asc' }],
    });

    res.json({
      inspections: inspections.map((ins) => ({
        ...ins,
        isOverdue:
          ins.status === InspectionStatus.SCHEDULED && ins.scheduledDate < now,
        photos: ins.photos.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
      })),
    });
  } catch (err) {
    next(err);
  }
});

inspectionsRouter.get('/:id', authenticate, async (req, res, next) => {
  try {
    const inspection = await prisma.inspection.findUnique({
      where: { id: String(req.params.id) },
      include: {
        waterSource: { include: { community: true } },
        inspector: { select: { id: true, fullName: true, email: true, phone: true } },
        createdBy: { select: { id: true, fullName: true } },
        photos: true,
      },
    });
    if (!inspection) throw new HttpError(404, 'Inspection not found');
    if (!assertOrgAccess(req, inspection.organizationId)) {
      throw new HttpError(403, 'Access denied');
    }

    res.json({
      inspection: {
        ...inspection,
        photos: inspection.photos.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
      },
    });
  } catch (err) {
    next(err);
  }
});

inspectionsRouter.post(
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
      const data = scheduleInspectionSchema.parse(req.body);
      const source = await prisma.waterSource.findUnique({
        where: { id: data.waterSourceId },
      });
      if (!source) throw new HttpError(404, 'Water source not found');
      if (!assertOrgAccess(req, source.organizationId)) {
        throw new HttpError(403, 'Access denied');
      }

      const inspectorId = data.inspectorId || (req.user!.role === RoleName.INSPECTOR ? req.user!.id : null);
      if (inspectorId) {
        const inspector = await prisma.user.findUnique({ where: { id: inspectorId } });
        if (!inspector || !inspector.isActive) {
          throw new HttpError(400, 'Selected inspector is invalid or inactive');
        }
      }

      const scheduledDate = new Date(data.scheduledDate);
      const inspection = await prisma.$transaction(async (tx) => {
        const inspectionCode = await generateNextCode(tx, 'inspection', 'INS');
        const created = await tx.inspection.create({
          data: {
            inspectionCode,
            waterSourceId: source.id,
            organizationId: source.organizationId,
            inspectorId,
            scheduledDate,
            status: InspectionStatus.SCHEDULED,
            observations: data.observations ?? null,
            createdById: req.user!.id,
          },
          include: {
            waterSource: { select: { id: true, sourceCode: true, name: true } },
            inspector: { select: { id: true, fullName: true } },
          },
        });

        await tx.waterSource.update({
          where: { id: source.id },
          data: { nextInspectionDate: scheduledDate },
        });

        return created;
      });

      if (inspectorId && inspectorId !== req.user!.id) {
        await notifyUser({
          userId: inspectorId,
          organizationId: source.organizationId,
          type: NotificationType.UPCOMING_INSPECTION,
          title: `Inspection scheduled: ${inspection.inspectionCode}`,
          message: `You are assigned to inspect ${source.name} (${source.sourceCode}) on ${scheduledDate.toLocaleDateString()}.`,
          titleKey: 'notifications.upcomingInspectionTitle',
          messageKey: 'notifications.upcomingInspectionMsg',
          metadata: {
            code: inspection.inspectionCode,
            sourceCode: source.sourceCode,
            sourceName: source.name,
          },
          entityType: 'INSPECTION',
          entityId: inspection.id,
        });
      }

      await recordAuditLog({
        userId: req.user!.id,
        organizationId: source.organizationId,
        action: 'INSPECTION_SCHEDULED',
        entityType: 'INSPECTION',
        entityId: inspection.id,
        details: { inspectionCode: inspection.inspectionCode, sourceCode: source.sourceCode },
        ipAddress: req.ip,
      });

      res.status(201).json({ inspection });
    } catch (err) {
      next(err);
    }
  }
);

function parseChecklist(raw: unknown): Prisma.InputJsonValue {
  if (!raw) return {};
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as Prisma.InputJsonValue;
    } catch {
      return {};
    }
  }
  return raw as Prisma.InputJsonValue;
}

inspectionsRouter.post(
  '/:id/complete',
  authenticate,
  authorize(
    RoleName.SUPER_ADMIN,
    RoleName.ORG_ADMIN,
    RoleName.COMMITTEE_MEMBER,
    RoleName.INSPECTOR
  ),
  uploadInspectionPhotos.array('photos', 4),
  async (req, res, next) => {
    try {
      const files = verifyAndCleanupUploadedFiles(
        req.files as Express.Multer.File[] | undefined,
        'inspections'
      );
      const data = completeInspectionSchema.parse(req.body);

      if (data.clientMutationId) {
        const existingMut = await prisma.inspection.findUnique({
          where: { clientMutationId: data.clientMutationId },
        });
        if (existingMut) {
          res.status(200).json({ deduplicated: true, inspection: existingMut });
          return;
        }
      }

      const existing = await prisma.inspection.findUnique({
        where: { id: String(req.params.id) },
        include: { waterSource: true },
      });
      if (!existing) throw new HttpError(404, 'Inspection not found');
      if (!assertOrgAccess(req, existing.organizationId)) {
        throw new HttpError(403, 'Access denied');
      }

      if (
        data.expectedUpdatedAt &&
        !data.forceOverwrite &&
        new Date(data.expectedUpdatedAt).getTime() < existing.updatedAt.getTime()
      ) {
        res.status(409).json({
          code: 'CONFLICT',
          error: 'Inspection was updated on the server while you were offline.',
          serverUpdatedAt: existing.updatedAt.toISOString(),
          serverStatus: existing.status,
        });
        return;
      }

      const now = new Date();
      const nextDate = data.nextInspectionDate
        ? new Date(data.nextInspectionDate)
        : new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

      const updated = await prisma.$transaction(async (tx) => {
        const ins = await tx.inspection.update({
          where: { id: existing.id },
          data: {
            status: InspectionStatus.COMPLETED,
            completedDate: now,
            inspectorId: existing.inspectorId ?? req.user!.id,
            result: data.result,
            sourceCondition: data.sourceCondition,
            checklist: parseChecklist(data.checklist),
            observations: data.observations ?? null,
            nextInspectionDate: nextDate,
            clientMutationId: data.clientMutationId ?? existing.clientMutationId,
            photos: {
              create: files.map((f) => ({
                filePath: f.relPath,
                originalName: f.originalName,
                mimeType: f.mimeType,
                sizeBytes: f.sizeBytes,
              })),
            },
          },
          include: {
            waterSource: true,
            inspector: { select: { id: true, fullName: true } },
            photos: true,
          },
        });

        await tx.waterSource.update({
          where: { id: existing.waterSourceId },
          data: {
            lastInspectionDate: now,
            nextInspectionDate: nextDate,
            status: data.sourceCondition,
          },
        });

        return ins;
      });

      if (
        data.result === InspectionResult.MAJOR_ISSUES ||
        data.result === InspectionResult.UNSAFE_NON_FUNCTIONAL
      ) {
        await notifyOrgStaff({
          organizationId: existing.organizationId,
          excludeUserId: req.user!.id,
          type: NotificationType.CRITICAL_ISSUE,
          title: `Inspection alert: ${existing.waterSource.sourceCode}`,
          message: `Inspection ${existing.inspectionCode} reported ${data.result} for ${existing.waterSource.name}.`,
          titleKey: 'notifications.inspectionAlertTitle',
          messageKey: 'notifications.inspectionAlertMsg',
          metadata: {
            code: existing.inspectionCode,
            sourceCode: existing.waterSource.sourceCode,
            sourceName: existing.waterSource.name,
            result: data.result,
          },
          entityType: 'INSPECTION',
          entityId: existing.id,
        });
      }

      await recordAuditLog({
        userId: req.user!.id,
        organizationId: existing.organizationId,
        action: 'INSPECTION_COMPLETED',
        entityType: 'INSPECTION',
        entityId: existing.id,
        details: {
          inspectionCode: existing.inspectionCode,
          result: data.result,
          sourceCondition: data.sourceCondition,
        },
        ipAddress: req.ip,
      });

      res.json({
        inspection: {
          ...updated,
          photos: updated.photos.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

inspectionsRouter.post(
  '/record-ad-hoc',
  authenticate,
  authorize(
    RoleName.SUPER_ADMIN,
    RoleName.ORG_ADMIN,
    RoleName.COMMITTEE_MEMBER,
    RoleName.INSPECTOR
  ),
  uploadInspectionPhotos.array('photos', 4),
  async (req, res, next) => {
    try {
      const files = verifyAndCleanupUploadedFiles(
        req.files as Express.Multer.File[] | undefined,
        'inspections'
      );
      const data = offlineRecordSchema.parse(req.body);

      if (data.clientMutationId) {
        const existingMut = await prisma.inspection.findUnique({
          where: { clientMutationId: data.clientMutationId },
        });
        if (existingMut) {
          res.status(200).json({ deduplicated: true, inspection: existingMut });
          return;
        }
      }

      const source = await prisma.waterSource.findUnique({
        where: { id: data.waterSourceId },
      });
      if (!source) throw new HttpError(404, 'Water source not found');
      if (!assertOrgAccess(req, source.organizationId)) {
        throw new HttpError(403, 'Access denied');
      }

      const now = new Date();
      const nextDate = data.nextInspectionDate
        ? new Date(data.nextInspectionDate)
        : new Date(now.getTime() + 90 * 24 * 60 * 60 * 1000);

      const created = await prisma.$transaction(async (tx) => {
        const inspectionCode = await generateNextCode(tx, 'inspection', 'INS');
        const ins = await tx.inspection.create({
          data: {
            inspectionCode,
            waterSourceId: source.id,
            organizationId: source.organizationId,
            inspectorId: req.user!.id,
            scheduledDate: data.scheduledDate ? new Date(data.scheduledDate) : now,
            completedDate: now,
            status: InspectionStatus.COMPLETED,
            result: data.result,
            sourceCondition: data.sourceCondition,
            checklist: parseChecklist(data.checklist),
            observations: data.observations ?? null,
            nextInspectionDate: nextDate,
            clientMutationId: data.clientMutationId ?? null,
            createdById: req.user!.id,
            photos: {
              create: files.map((f) => ({
                filePath: f.relPath,
                originalName: f.originalName,
                mimeType: f.mimeType,
                sizeBytes: f.sizeBytes,
              })),
            },
          },
          include: {
            waterSource: true,
            inspector: { select: { id: true, fullName: true } },
            photos: true,
          },
        });

        await tx.waterSource.update({
          where: { id: source.id },
          data: {
            lastInspectionDate: now,
            nextInspectionDate: nextDate,
            status: data.sourceCondition,
          },
        });

        return ins;
      });

      res.status(201).json({
        inspection: {
          ...created,
          photos: created.photos.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);
