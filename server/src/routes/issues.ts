import { Router } from 'express';
import {
  IssueCategory,
  IssuePriority,
  IssueStatus,
  NotificationType,
  Prisma,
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
import { generateNextCode } from '../utils/codes.js';
import { eventBus } from '../utils/eventBus.js';
import { notifyOrgStaff, notifyUser } from '../utils/notifications.js';
import {
  createUploader,
  toSignedUrl,
  verifyAndCleanupUploadedFiles,
} from '../utils/upload.js';

export const issuesRouter = Router();
const uploadIssuePhotos = createUploader('issues');

const createIssueSchema = z.object({
  waterSourceId: z.string().uuid(),
  category: z.nativeEnum(IssueCategory),
  priority: z.nativeEnum(IssuePriority).default(IssuePriority.MEDIUM),
  description: z.string().max(1500).optional().nullable(),
  clientMutationId: z.string().max(100).optional().nullable(),
});

const updateIssueSchema = z.object({
  status: z.nativeEnum(IssueStatus).optional(),
  priority: z.nativeEnum(IssuePriority).optional(),
  internalNotes: z.string().max(2000).optional().nullable(),
  resolutionNotes: z.string().max(2000).optional().nullable(),
  note: z.string().max(500).optional(),
});

const assignRepairSchema = z.object({
  workerId: z.string().uuid(),
  priority: z.nativeEnum(IssuePriority).optional(),
  notes: z.string().max(1500).optional().nullable(),
});

function buildIssueWhere(req: Parameters<Parameters<typeof issuesRouter.get>[1]>[0]): Prisma.IssueWhereInput {
  const scopedOrgId = getScopedOrgId(req, req.query.organizationId as string | undefined);
  const status = req.query.status as IssueStatus | undefined;
  const priority = req.query.priority as IssuePriority | undefined;
  const category = req.query.category as IssueCategory | undefined;
  const communityId = req.query.communityId as string | undefined;
  const waterSourceId = req.query.waterSourceId as string | undefined;
  const assignedToId = req.query.assignedToId as string | undefined;
  const dateFrom = req.query.dateFrom as string | undefined;
  const dateTo = req.query.dateTo as string | undefined;
  const search = (req.query.search as string | undefined)?.trim();

  return {
    ...(scopedOrgId ? { organizationId: scopedOrgId } : {}),
    ...(status ? { status } : {}),
    ...(priority ? { priority } : {}),
    ...(category ? { category } : {}),
    ...(waterSourceId ? { waterSourceId } : {}),
    ...(assignedToId ? { assignedToId } : {}),
    ...(communityId ? { waterSource: { communityId } } : {}),
    ...(dateFrom || dateTo
      ? {
          reportedAt: {
            ...(dateFrom ? { gte: new Date(dateFrom) } : {}),
            ...(dateTo ? { lte: new Date(`${dateTo}T23:59:59.999Z`) } : {}),
          },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { issueCode: { contains: search, mode: 'insensitive' } },
            { description: { contains: search, mode: 'insensitive' } },
            { waterSource: { name: { contains: search, mode: 'insensitive' } } },
            { waterSource: { sourceCode: { contains: search, mode: 'insensitive' } } },
            { waterSource: { communityName: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };
}

function escapeCsv(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

issuesRouter.get('/', authenticate, async (req, res, next) => {
  try {
    const where = buildIssueWhere(req);
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize || 20)));

    const [total, rows] = await Promise.all([
      prisma.issue.count({ where }),
      prisma.issue.findMany({
        where,
        include: {
          waterSource: {
            select: {
              id: true,
              sourceCode: true,
              name: true,
              type: true,
              status: true,
              communityName: true,
              latitude: true,
              longitude: true,
            },
          },
          assignedTo: { select: { id: true, fullName: true, phone: true } },
          photos: true,
          _count: { select: { repairAssignments: true, history: true } },
        },
        orderBy: [{ reportedAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
    ]);

    res.json({
      issues: rows.map((iss) => ({
        ...iss,
        photos: iss.photos.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
      })),
      pagination: {
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    });
  } catch (err) {
    next(err);
  }
});

issuesRouter.get('/export/csv', authenticate, async (req, res, next) => {
  try {
    const where = buildIssueWhere(req);
    const issues = await prisma.issue.findMany({
      where,
      include: {
        waterSource: { select: { sourceCode: true, name: true, communityName: true, type: true } },
        assignedTo: { select: { fullName: true } },
      },
      orderBy: { reportedAt: 'desc' },
      take: 2000,
    });

    const headers = [
      'Issue ID',
      'Source Code',
      'Source Name',
      'Community / Village',
      'Source Type',
      'Category',
      'Priority',
      'Status',
      'Assigned To',
      'Public Report',
      'Reporter Name',
      'Reported At',
      'Resolved At',
      'Description',
      'Resolution Notes',
    ];

    const lines = [
      headers.map(escapeCsv).join(','),
      ...issues.map((i) =>
        [
          i.issueCode,
          i.waterSource.sourceCode,
          i.waterSource.name,
          i.waterSource.communityName,
          i.waterSource.type,
          i.category,
          i.priority,
          i.status,
          i.assignedTo?.fullName ?? '',
          i.isPublicReport ? 'Yes' : 'No',
          i.reporterName ?? '',
          i.reportedAt.toISOString(),
          i.resolvedAt ? i.resolvedAt.toISOString() : '',
          i.description ?? '',
          i.resolutionNotes ?? '',
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];

    const csvWithBom = `\uFEFF${lines.join('\r\n')}`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="waterwatch-issues.csv"');
    res.send(csvWithBom);
  } catch (err) {
    next(err);
  }
});

issuesRouter.get('/:id', authenticate, async (req, res, next) => {
  try {
    const issue = await prisma.issue.findUnique({
      where: { id: String(req.params.id) },
      include: {
        waterSource: {
          include: {
            community: true,
            organization: { select: { id: true, name: true, code: true } },
          },
        },
        assignedTo: { select: { id: true, fullName: true, email: true, phone: true } },
        reportedBy: { select: { id: true, fullName: true, email: true } },
        photos: true,
        history: {
          orderBy: { createdAt: 'asc' },
          include: { changedBy: { select: { id: true, fullName: true, role: true } } },
        },
        repairAssignments: {
          orderBy: { assignedAt: 'desc' },
          include: {
            assignedWorker: { select: { id: true, fullName: true, phone: true } },
            assignedBy: { select: { id: true, fullName: true } },
            records: {
              orderBy: { createdAt: 'desc' },
              include: { photos: true },
            },
          },
        },
      },
    });

    if (!issue) throw new HttpError(404, 'Issue not found');
    if (!assertOrgAccess(req, issue.organizationId)) {
      throw new HttpError(403, 'Access denied');
    }

    res.json({
      issue: {
        ...issue,
        photos: issue.photos.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
        repairAssignments: issue.repairAssignments.map((rep) => ({
          ...rep,
          records: rep.records.map((rec) => ({
            ...rec,
            photos: rec.photos.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
          })),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

issuesRouter.post(
  '/',
  authenticate,
  uploadIssuePhotos.array('photos', 3),
  async (req, res, next) => {
    try {
      const files = verifyAndCleanupUploadedFiles(
        req.files as Express.Multer.File[] | undefined,
        'issues'
      );
      const data = createIssueSchema.parse(req.body);

      if (data.clientMutationId) {
        const existing = await prisma.issue.findUnique({
          where: { clientMutationId: data.clientMutationId },
        });
        if (existing) {
          res.status(200).json({ deduplicated: true, issue: existing });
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

      const issue = await prisma.$transaction(async (tx) => {
        const issueCode = await generateNextCode(tx, 'issue', 'ISS');
        return tx.issue.create({
          data: {
            issueCode,
            waterSourceId: source.id,
            organizationId: source.organizationId,
            category: data.category,
            priority: data.priority,
            status: IssueStatus.CONFIRMED,
            description: data.description ?? null,
            isPublicReport: false,
            reportedById: req.user!.id,
            clientMutationId: data.clientMutationId ?? null,
            photos: {
              create: files.map((f) => ({
                filePath: f.relPath,
                originalName: f.originalName,
                mimeType: f.mimeType,
                sizeBytes: f.sizeBytes,
              })),
            },
            history: {
              create: {
                fromStatus: null,
                toStatus: IssueStatus.CONFIRMED,
                changedById: req.user!.id,
                changedByName: req.user!.fullName,
                note: 'Issue logged internally by authorized staff',
              },
            },
          },
          include: {
            waterSource: {
              select: { id: true, sourceCode: true, name: true, communityName: true },
            },
            photos: true,
          },
        });
      });

      eventBus.emitNewIssue({
        organizationId: source.organizationId,
        issueId: issue.id,
        issueCode: issue.issueCode,
        sourceCode: source.sourceCode,
        sourceName: source.name,
        communityName: source.communityName,
        category: issue.category,
        priority: issue.priority,
        description: issue.description,
        reportedAt: issue.reportedAt.toISOString(),
        reporterName: req.user!.fullName,
      });

      await notifyOrgStaff({
        organizationId: source.organizationId,
        excludeUserId: req.user!.id,
        type:
          issue.priority === IssuePriority.CRITICAL
            ? NotificationType.CRITICAL_ISSUE
            : NotificationType.NEW_ISSUE,
        title: `New issue ${issue.issueCode} at ${source.sourceCode}`,
        message: `${req.user!.fullName} logged ${issue.category} on ${source.name}.`,
        titleKey:
          issue.priority === IssuePriority.CRITICAL
            ? 'notifications.criticalIssueTitle'
            : 'notifications.newIssueTitle',
        messageKey: 'notifications.newIssueMsg',
        metadata: {
          issueCode: issue.issueCode,
          sourceCode: source.sourceCode,
          sourceName: source.name,
          category: issue.category,
        },
        entityType: 'ISSUE',
        entityId: issue.id,
      });

      res.status(201).json({
        issue: {
          ...issue,
          photos: issue.photos.map((p) => ({ ...p, url: toSignedUrl(p.filePath) })),
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

issuesRouter.patch(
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
      const existing = await prisma.issue.findUnique({
        where: { id: String(req.params.id) },
        include: { waterSource: true },
      });
      if (!existing) throw new HttpError(404, 'Issue not found');
      if (!assertOrgAccess(req, existing.organizationId)) {
        throw new HttpError(403, 'Access denied');
      }

      const data = updateIssueSchema.parse(req.body);
      const nextStatus = data.status ?? existing.status;
      const isResolved = nextStatus === IssueStatus.RESOLVED;

      const updated = await prisma.$transaction(async (tx) => {
        const issue = await tx.issue.update({
          where: { id: existing.id },
          data: {
            ...(data.status !== undefined ? { status: data.status } : {}),
            ...(data.priority !== undefined ? { priority: data.priority } : {}),
            ...(data.internalNotes !== undefined
              ? { internalNotes: data.internalNotes }
              : {}),
            ...(data.resolutionNotes !== undefined
              ? { resolutionNotes: data.resolutionNotes }
              : {}),
            ...(isResolved && !existing.resolvedAt ? { resolvedAt: new Date() } : {}),
          },
          include: {
            waterSource: true,
            assignedTo: { select: { id: true, fullName: true } },
            history: { orderBy: { createdAt: 'asc' } },
          },
        });

        if (data.status && data.status !== existing.status) {
          await tx.issueHistory.create({
            data: {
              issueId: existing.id,
              fromStatus: existing.status,
              toStatus: data.status,
              changedById: req.user!.id,
              changedByName: req.user!.fullName,
              note: data.note || data.resolutionNotes || null,
            },
          });

          if (
            data.status === IssueStatus.CONFIRMED &&
            (existing.category === IssueCategory.NO_WATER ||
              existing.category === IssueCategory.BROKEN_PUMP)
          ) {
            await tx.waterSource.update({
              where: { id: existing.waterSourceId },
              data: { status: WaterSourceStatus.OUT_OF_SERVICE },
            });
          } else if (data.status === IssueStatus.RESOLVED) {
            const remainingOpen = await tx.issue.count({
              where: {
                waterSourceId: existing.waterSourceId,
                id: { not: existing.id },
                status: {
                  in: [
                    IssueStatus.REPORTED,
                    IssueStatus.CONFIRMED,
                    IssueStatus.ASSIGNED,
                    IssueStatus.REPAIR_IN_PROGRESS,
                  ],
                },
              },
            });
            if (remainingOpen === 0) {
              await tx.waterSource.update({
                where: { id: existing.waterSourceId },
                data: { status: WaterSourceStatus.OPERATIONAL },
              });
            }
          }
        }

        return issue;
      });

      await recordAuditLog({
        userId: req.user!.id,
        organizationId: existing.organizationId,
        action: 'ISSUE_UPDATED',
        entityType: 'ISSUE',
        entityId: existing.id,
        details: {
          issueCode: existing.issueCode,
          fromStatus: existing.status,
          toStatus: nextStatus,
          priority: updated.priority,
        },
        ipAddress: req.ip,
      });

      res.json({ issue: updated });
    } catch (err) {
      next(err);
    }
  }
);

issuesRouter.post(
  '/:id/assign-repair',
  authenticate,
  authorize(RoleName.SUPER_ADMIN, RoleName.ORG_ADMIN, RoleName.COMMITTEE_MEMBER),
  async (req, res, next) => {
    try {
      const existing = await prisma.issue.findUnique({
        where: { id: String(req.params.id) },
        include: { waterSource: true },
      });
      if (!existing) throw new HttpError(404, 'Issue not found');
      if (!assertOrgAccess(req, existing.organizationId)) {
        throw new HttpError(403, 'Access denied');
      }

      const data = assignRepairSchema.parse(req.body);
      const worker = await prisma.user.findUnique({ where: { id: data.workerId } });
      if (!worker || !worker.isActive) {
        throw new HttpError(400, 'Selected repair worker is invalid or inactive');
      }
      if (worker.organizationId !== existing.organizationId && req.user!.role !== RoleName.SUPER_ADMIN) {
        throw new HttpError(403, 'Cannot assign a worker from another organization');
      }

      const result = await prisma.$transaction(async (tx) => {
        const repairCode = await generateNextCode(tx, 'repairAssignment', 'REP');

        const assignment = await tx.repairAssignment.create({
          data: {
            repairCode,
            issueId: existing.id,
            waterSourceId: existing.waterSourceId,
            organizationId: existing.organizationId,
            assignedWorkerId: worker.id,
            assignedById: req.user!.id,
            status: RepairStatus.ASSIGNED,
            notes: data.notes ?? null,
          },
          include: {
            assignedWorker: { select: { id: true, fullName: true, phone: true } },
            waterSource: { select: { id: true, sourceCode: true, name: true } },
          },
        });

        const issue = await tx.issue.update({
          where: { id: existing.id },
          data: {
            status: IssueStatus.ASSIGNED,
            assignedToId: worker.id,
            ...(data.priority ? { priority: data.priority } : {}),
          },
        });

        await tx.issueHistory.create({
          data: {
            issueId: existing.id,
            fromStatus: existing.status,
            toStatus: IssueStatus.ASSIGNED,
            changedById: req.user!.id,
            changedByName: req.user!.fullName,
            note: `Assigned repair ${repairCode} to ${worker.fullName}`,
          },
        });

        await tx.waterSource.update({
          where: { id: existing.waterSourceId },
          data: { status: WaterSourceStatus.UNDER_REPAIR },
        });

        return { assignment, issue };
      });

      await notifyUser({
        userId: worker.id,
        organizationId: existing.organizationId,
        type: NotificationType.REPAIR_ASSIGNED,
        title: `New repair assigned: ${result.assignment.repairCode}`,
        message: `Assigned to repair ${existing.waterSource.name} (${existing.waterSource.sourceCode}).`,
        titleKey: 'notifications.repairAssignedTitle',
        messageKey: 'notifications.repairAssignedMsg',
        metadata: {
          repairCode: result.assignment.repairCode,
          sourceCode: existing.waterSource.sourceCode,
          sourceName: existing.waterSource.name,
        },
        entityType: 'REPAIR',
        entityId: result.assignment.id,
      });

      await recordAuditLog({
        userId: req.user!.id,
        organizationId: existing.organizationId,
        action: 'REPAIR_ASSIGNED',
        entityType: 'REPAIR_ASSIGNMENT',
        entityId: result.assignment.id,
        details: {
          repairCode: result.assignment.repairCode,
          issueCode: existing.issueCode,
          workerId: worker.id,
        },
        ipAddress: req.ip,
      });

      res.status(201).json(result);
    } catch (err) {
      next(err);
    }
  }
);
