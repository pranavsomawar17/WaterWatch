import { Router } from 'express';
import {
  IssueStatus,
  NotificationType,
  RepairPhotoPhase,
  RepairStatus,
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
import { notifyOrgStaff } from '../utils/notifications.js';
import {
  createUploader,
  toSignedUrl,
  verifyAndCleanupUploadedFiles,
} from '../utils/upload.js';

export const repairsRouter = Router();
const uploadRepairPhotos = createUploader('repairs');

const startRepairSchema = z.object({
  notes: z.string().max(1000).optional(),
  expectedUpdatedAt: z.string().optional(),
  forceOverwrite: z.boolean().optional(),
});

const completeRepairSchema = z.object({
  workDescription: z.string().min(2).max(2000),
  materialsUsed: z.string().max(1000).optional().nullable(),
  resolutionNotes: z.string().max(2000).optional().nullable(),
  durationMinutes: z.coerce.number().int().min(0).max(100000).optional(),
  outcome: z.enum(['COMPLETED', 'UNABLE_TO_COMPLETE']).default('COMPLETED'),
  resultingSourceStatus: z.nativeEnum(WaterSourceStatus).optional(),
  clientMutationId: z.string().max(100).optional().nullable(),
  expectedUpdatedAt: z.string().optional(),
  forceOverwrite: z.coerce.boolean().optional(),
});

repairsRouter.get('/', authenticate, async (req, res, next) => {
  try {
    const scopedOrgId = getScopedOrgId(req, req.query.organizationId as string | undefined);
    const status = req.query.status as RepairStatus | undefined;
    const mineOnly =
      req.query.mine === 'true' || req.user!.role === RoleName.REPAIR_WORKER;

    const repairs = await prisma.repairAssignment.findMany({
      where: {
        ...(scopedOrgId ? { organizationId: scopedOrgId } : {}),
        ...(status ? { status } : {}),
        ...(mineOnly ? { assignedWorkerId: req.user!.id } : {}),
      },
      include: {
        waterSource: {
          select: {
            id: true,
            sourceCode: true,
            name: true,
            type: true,
            address: true,
            communityName: true,
            latitude: true,
            longitude: true,
            status: true,
          },
        },
        issue: {
          select: {
            id: true,
            issueCode: true,
            category: true,
            priority: true,
            status: true,
            description: true,
            reportedAt: true,
          },
        },
        assignedWorker: { select: { id: true, fullName: true, phone: true } },
        assignedBy: { select: { id: true, fullName: true } },
        records: {
          orderBy: { createdAt: 'desc' },
          include: { photos: true },
        },
      },
      orderBy: [{ assignedAt: 'desc' }],
    });

    res.json({
      repairs: repairs.map((r) => ({
        ...r,
        records: r.records.map((rec) => ({
          ...rec,
          photos: rec.photos.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
        })),
      })),
    });
  } catch (err) {
    next(err);
  }
});

repairsRouter.get('/:id', authenticate, async (req, res, next) => {
  try {
    const repair = await prisma.repairAssignment.findUnique({
      where: { id: String(req.params.id) },
      include: {
        waterSource: { include: { community: true } },
        issue: { include: { photos: true, history: { orderBy: { createdAt: 'asc' } } } },
        assignedWorker: { select: { id: true, fullName: true, phone: true, email: true } },
        assignedBy: { select: { id: true, fullName: true } },
        records: {
          orderBy: { createdAt: 'desc' },
          include: {
            worker: { select: { id: true, fullName: true } },
            photos: true,
          },
        },
      },
    });
    if (!repair) throw new HttpError(404, 'Repair assignment not found');
    if (!assertOrgAccess(req, repair.organizationId)) {
      throw new HttpError(403, 'Access denied');
    }

    res.json({
      repair: {
        ...repair,
        issue: {
          ...repair.issue,
          photos: repair.issue.photos.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
        },
        records: repair.records.map((rec) => ({
          ...rec,
          photos: rec.photos.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

repairsRouter.post(
  '/:id/start',
  authenticate,
  authorize(
    RoleName.SUPER_ADMIN,
    RoleName.ORG_ADMIN,
    RoleName.COMMITTEE_MEMBER,
    RoleName.REPAIR_WORKER
  ),
  async (req, res, next) => {
    try {
      const repair = await prisma.repairAssignment.findUnique({
        where: { id: String(req.params.id) },
        include: { issue: true, waterSource: true },
      });
      if (!repair) throw new HttpError(404, 'Repair assignment not found');
      if (!assertOrgAccess(req, repair.organizationId)) {
        throw new HttpError(403, 'Access denied');
      }
      if (
        req.user!.role === RoleName.REPAIR_WORKER &&
        repair.assignedWorkerId !== req.user!.id
      ) {
        throw new HttpError(403, 'This repair is assigned to another worker');
      }

      const data = startRepairSchema.parse(req.body ?? {});

      if (
        data.expectedUpdatedAt &&
        !data.forceOverwrite &&
        new Date(data.expectedUpdatedAt).getTime() < repair.updatedAt.getTime()
      ) {
        res.status(409).json({
          code: 'CONFLICT',
          error: 'This repair record was updated on the server while you were offline.',
          serverUpdatedAt: repair.updatedAt.toISOString(),
          serverStatus: repair.status,
        });
        return;
      }

      const now = new Date();
      const updated = await prisma.$transaction(async (tx) => {
        const assignment = await tx.repairAssignment.update({
          where: { id: repair.id },
          data: {
            status: RepairStatus.IN_PROGRESS,
            startedAt: repair.startedAt ?? now,
            ...(data.notes ? { notes: data.notes } : {}),
          },
        });

        if (repair.issue.status !== IssueStatus.REPAIR_IN_PROGRESS) {
          await tx.issue.update({
            where: { id: repair.issueId },
            data: { status: IssueStatus.REPAIR_IN_PROGRESS },
          });
          await tx.issueHistory.create({
            data: {
              issueId: repair.issueId,
              fromStatus: repair.issue.status,
              toStatus: IssueStatus.REPAIR_IN_PROGRESS,
              changedById: req.user!.id,
              changedByName: req.user!.fullName,
              note: `Repair ${repair.repairCode} started`,
            },
          });
        }

        await tx.waterSource.update({
          where: { id: repair.waterSourceId },
          data: { status: WaterSourceStatus.UNDER_REPAIR },
        });

        return assignment;
      });

      await notifyOrgStaff({
        organizationId: repair.organizationId,
        excludeUserId: req.user!.id,
        type: NotificationType.REPAIR_STATUS,
        title: `Repair started: ${repair.repairCode}`,
        message: `${req.user!.fullName} started work on ${repair.waterSource.name} (${repair.waterSource.sourceCode}).`,
        titleKey: 'notifications.repairStartedTitle',
        messageKey: 'notifications.repairStartedMsg',
        metadata: {
          repairCode: repair.repairCode,
          sourceCode: repair.waterSource.sourceCode,
          sourceName: repair.waterSource.name,
          workerName: req.user!.fullName,
        },
        entityType: 'REPAIR',
        entityId: repair.id,
      });

      res.json({ repair: updated });
    } catch (err) {
      next(err);
    }
  }
);

repairsRouter.post(
  '/:id/complete',
  authenticate,
  authorize(
    RoleName.SUPER_ADMIN,
    RoleName.ORG_ADMIN,
    RoleName.COMMITTEE_MEMBER,
    RoleName.REPAIR_WORKER
  ),
  uploadRepairPhotos.fields([
    { name: 'beforePhotos', maxCount: 3 },
    { name: 'afterPhotos', maxCount: 3 },
  ]),
  async (req, res, next) => {
    try {
      const filesObj = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
      const beforeFiles = verifyAndCleanupUploadedFiles(filesObj.beforePhotos, 'repairs');
      const afterFiles = verifyAndCleanupUploadedFiles(filesObj.afterPhotos, 'repairs');

      const data = completeRepairSchema.parse(req.body);

      if (data.clientMutationId) {
        const existingRec = await prisma.repairRecord.findUnique({
          where: { clientMutationId: data.clientMutationId },
        });
        if (existingRec) {
          res.status(200).json({ deduplicated: true, record: existingRec });
          return;
        }
      }

      const repair = await prisma.repairAssignment.findUnique({
        where: { id: String(req.params.id) },
        include: { issue: true, waterSource: true },
      });
      if (!repair) throw new HttpError(404, 'Repair assignment not found');
      if (!assertOrgAccess(req, repair.organizationId)) {
        throw new HttpError(403, 'Access denied');
      }
      if (
        req.user!.role === RoleName.REPAIR_WORKER &&
        repair.assignedWorkerId !== req.user!.id
      ) {
        throw new HttpError(403, 'This repair is assigned to another worker');
      }

      if (
        data.expectedUpdatedAt &&
        !data.forceOverwrite &&
        new Date(data.expectedUpdatedAt).getTime() < repair.updatedAt.getTime()
      ) {
        res.status(409).json({
          code: 'CONFLICT',
          error: 'This repair assignment changed on the server while you were offline.',
          serverUpdatedAt: repair.updatedAt.toISOString(),
          serverStatus: repair.status,
        });
        return;
      }

      const now = new Date();
      const startedAt = repair.startedAt ?? repair.assignedAt;
      const computedDuration =
        data.durationMinutes !== undefined
          ? data.durationMinutes
          : Math.max(1, Math.round((now.getTime() - startedAt.getTime()) / 60000));

      const isSuccess = data.outcome === 'COMPLETED';
      const nextRepairStatus = isSuccess
        ? RepairStatus.COMPLETED
        : RepairStatus.UNABLE_TO_COMPLETE;
      const nextIssueStatus = isSuccess
        ? IssueStatus.RESOLVED
        : IssueStatus.UNABLE_TO_RESOLVE;
      const nextSourceStatus =
        data.resultingSourceStatus ??
        (isSuccess ? WaterSourceStatus.OPERATIONAL : WaterSourceStatus.OUT_OF_SERVICE);

      const result = await prisma.$transaction(async (tx) => {
        const record = await tx.repairRecord.create({
          data: {
            repairAssignmentId: repair.id,
            workerId: req.user!.id,
            workDescription: data.workDescription,
            materialsUsed: data.materialsUsed ?? null,
            resolutionNotes: data.resolutionNotes ?? null,
            durationMinutes: computedDuration,
            clientMutationId: data.clientMutationId ?? null,
            photos: {
              create: [
                ...beforeFiles.map((f) => ({
                  phase: RepairPhotoPhase.BEFORE,
                  filePath: f.relPath,
                  originalName: f.originalName,
                  mimeType: f.mimeType,
                  sizeBytes: f.sizeBytes,
                })),
                ...afterFiles.map((f) => ({
                  phase: RepairPhotoPhase.AFTER,
                  filePath: f.relPath,
                  originalName: f.originalName,
                  mimeType: f.mimeType,
                  sizeBytes: f.sizeBytes,
                })),
              ],
            },
          },
          include: { photos: true },
        });

        const assignment = await tx.repairAssignment.update({
          where: { id: repair.id },
          data: {
            status: nextRepairStatus,
            startedAt: repair.startedAt ?? startedAt,
            completedAt: now,
          },
        });

        await tx.issue.update({
          where: { id: repair.issueId },
          data: {
            status: nextIssueStatus,
            resolutionNotes: data.resolutionNotes ?? data.workDescription,
            ...(isSuccess ? { resolvedAt: now } : {}),
          },
        });

        await tx.issueHistory.create({
          data: {
            issueId: repair.issueId,
            fromStatus: repair.issue.status,
            toStatus: nextIssueStatus,
            changedById: req.user!.id,
            changedByName: req.user!.fullName,
            note: data.resolutionNotes || data.workDescription,
          },
        });

        await tx.waterSource.update({
          where: { id: repair.waterSourceId },
          data: { status: nextSourceStatus },
        });

        return { assignment, record };
      });

      await notifyOrgStaff({
        organizationId: repair.organizationId,
        excludeUserId: req.user!.id,
        type: isSuccess ? NotificationType.REPAIR_COMPLETED : NotificationType.REPAIR_STATUS,
        title: `${isSuccess ? 'Repair completed' : 'Repair update'}: ${repair.repairCode}`,
        message: `${req.user!.fullName} marked ${repair.waterSource.name} (${repair.waterSource.sourceCode}) as ${nextRepairStatus}.`,
        titleKey: isSuccess
          ? 'notifications.repairCompletedTitle'
          : 'notifications.repairStatusTitle',
        messageKey: 'notifications.repairCompletedMsg',
        metadata: {
          repairCode: repair.repairCode,
          sourceCode: repair.waterSource.sourceCode,
          sourceName: repair.waterSource.name,
          status: nextRepairStatus,
        },
        entityType: 'REPAIR',
        entityId: repair.id,
      });

      await recordAuditLog({
        userId: req.user!.id,
        organizationId: repair.organizationId,
        action: isSuccess ? 'REPAIR_COMPLETED' : 'REPAIR_UNABLE',
        entityType: 'REPAIR_ASSIGNMENT',
        entityId: repair.id,
        details: {
          repairCode: repair.repairCode,
          durationMinutes: computedDuration,
          resultingSourceStatus: nextSourceStatus,
        },
        ipAddress: req.ip,
      });

      res.json({
        repair: result.assignment,
        record: {
          ...result.record,
          photos: result.record.photos.map((p) => ({
            ...p,
            url: toSignedUrl(p.filePath),
          })),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);
