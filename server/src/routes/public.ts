import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  IssueCategory,
  IssuePriority,
  IssueStatus,
  NotificationType,
} from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../db/prisma.js';
import { HttpError } from '../middleware/errorHandler.js';
import { generateNextCode } from '../utils/codes.js';
import { eventBus } from '../utils/eventBus.js';
import { notifyOrgStaff } from '../utils/notifications.js';
import {
  createUploader,
  toSignedUrl,
  verifyAndCleanupUploadedFiles,
} from '../utils/upload.js';

export const publicRouter = Router();
const uploadIssuePhotos = createUploader('issues');

const publicReportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many reports submitted from this connection. Please try again shortly.' },
});

const publicReportSchema = z.object({
  sourceCode: z.string().min(2).max(40),
  category: z.nativeEnum(IssueCategory),
  description: z.string().max(1500).optional().nullable(),
  reporterName: z.string().max(100).optional().nullable(),
  reporterContact: z.string().max(60).optional().nullable(),
  clientMutationId: z.string().max(100).optional().nullable(),
  website: z.string().optional(), // honeypot spam field
});

const CATEGORY_DEFAULT_PRIORITY: Record<IssueCategory, IssuePriority> = {
  UNSAFE_APPEARANCE: IssuePriority.CRITICAL,
  NO_WATER: IssuePriority.HIGH,
  BROKEN_PUMP: IssuePriority.HIGH,
  LEAK: IssuePriority.MEDIUM,
  LOW_FLOW: IssuePriority.MEDIUM,
  PHYSICAL_DAMAGE: IssuePriority.MEDIUM,
  OTHER: IssuePriority.LOW,
};

publicRouter.get('/sources/:sourceCode', async (req, res, next) => {
  try {
    const code = String(req.params.sourceCode).trim().toUpperCase();
    const source = await prisma.waterSource.findFirst({
      where: {
        OR: [{ sourceCode: code }, { qrToken: code }],
      },
      include: {
        community: { select: { name: true, nameHi: true, nameMr: true, block: true, district: true } },
        organization: { select: { name: true, type: true, contactPhone: true } },
        photos: { orderBy: { createdAt: 'desc' }, take: 3 },
        _count: {
          select: {
            issues: {
              where: {
                status: {
                  in: ['REPORTED', 'CONFIRMED', 'ASSIGNED', 'REPAIR_IN_PROGRESS'],
                },
              },
            },
          },
        },
      },
    });

    if (!source) {
      res.status(404).json({
        code: 'SOURCE_NOT_FOUND',
        error: 'Water source identifier was not recognized.',
      });
      return;
    }

    if (source.isArchived) {
      res.status(410).json({
        code: 'SOURCE_ARCHIVED',
        error: 'This water source has been archived and is no longer active.',
        source: {
          sourceCode: source.sourceCode,
          name: source.name,
          communityName: source.communityName,
          archivedAt: source.archivedAt,
        },
      });
      return;
    }

    res.json({
      source: {
        id: source.id,
        sourceCode: source.sourceCode,
        name: source.name,
        type: source.type,
        description: source.description,
        address: source.address,
        latitude: source.latitude,
        longitude: source.longitude,
        status: source.status,
        communityName: source.communityName,
        community: source.community,
        organization: source.organization,
        lastInspectionDate: source.lastInspectionDate,
        openIssueCount: source._count.issues,
        photos: source.photos.map((p) => ({
          id: p.id,
          url: toSignedUrl(p.filePath),
          caption: p.caption,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
});

publicRouter.post(
  '/reports',
  publicReportLimiter,
  uploadIssuePhotos.array('photos', 3),
  async (req, res, next) => {
    try {
      const files = verifyAndCleanupUploadedFiles(
        req.files as Express.Multer.File[] | undefined,
        'issues'
      );
      const data = publicReportSchema.parse(req.body);

      if (data.website && data.website.trim().length > 0) {
        throw new HttpError(400, 'Invalid submission detected.');
      }

      if (data.clientMutationId) {
        const existing = await prisma.issue.findUnique({
          where: { clientMutationId: data.clientMutationId },
          include: { waterSource: { select: { sourceCode: true, name: true } } },
        });
        if (existing) {
          res.status(200).json({
            deduplicated: true,
            issue: {
              id: existing.id,
              issueCode: existing.issueCode,
              status: existing.status,
              priority: existing.priority,
              category: existing.category,
              reportedAt: existing.reportedAt,
              waterSource: existing.waterSource,
            },
          });
          return;
        }
      }

      const code = data.sourceCode.trim().toUpperCase();
      const source = await prisma.waterSource.findFirst({
        where: { OR: [{ sourceCode: code }, { qrToken: code }] },
      });

      if (!source) {
        throw new HttpError(404, 'Water source not found');
      }
      if (source.isArchived) {
        throw new HttpError(410, 'Cannot submit reports for an archived water source');
      }

      const priority = CATEGORY_DEFAULT_PRIORITY[data.category];

      const issue = await prisma.$transaction(async (tx) => {
        const issueCode = await generateNextCode(tx, 'issue', 'ISS');
        return tx.issue.create({
          data: {
            issueCode,
            waterSourceId: source.id,
            organizationId: source.organizationId,
            category: data.category,
            priority,
            status: IssueStatus.REPORTED,
            description: data.description?.trim() || null,
            reporterName: data.reporterName?.trim() || null,
            reporterContact: data.reporterContact?.trim() || null,
            isPublicReport: true,
            clientMutationId: data.clientMutationId || null,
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
                toStatus: IssueStatus.REPORTED,
                changedByName: data.reporterName?.trim() || 'Community Resident',
                note: 'Submitted via public QR reporting portal',
              },
            },
          },
          include: {
            waterSource: {
              select: { sourceCode: true, name: true, communityName: true },
            },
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
        reporterName: issue.reporterName,
      });

      const isCritical = priority === IssuePriority.CRITICAL;
      await notifyOrgStaff({
        organizationId: source.organizationId,
        type: isCritical ? NotificationType.CRITICAL_ISSUE : NotificationType.NEW_ISSUE,
        title: `${isCritical ? 'Critical ' : ''}Issue reported at ${source.sourceCode}`,
        message: `${issue.issueCode} (${issue.category}) reported for ${source.name}.`,
        titleKey: isCritical
          ? 'notifications.criticalIssueTitle'
          : 'notifications.newIssueTitle',
        messageKey: 'notifications.newIssueMsg',
        metadata: {
          issueCode: issue.issueCode,
          sourceCode: source.sourceCode,
          sourceName: source.name,
          category: issue.category,
          priority: issue.priority,
        },
        entityType: 'ISSUE',
        entityId: issue.id,
      });

      res.status(201).json({
        issue: {
          id: issue.id,
          issueCode: issue.issueCode,
          status: issue.status,
          priority: issue.priority,
          category: issue.category,
          reportedAt: issue.reportedAt,
          waterSource: issue.waterSource,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

publicRouter.get('/issues/:issueCode/status', async (req, res, next) => {
  try {
    const issue = await prisma.issue.findUnique({
      where: { issueCode: String(req.params.issueCode).trim().toUpperCase() },
      select: {
        issueCode: true,
        category: true,
        priority: true,
        status: true,
        reportedAt: true,
        resolvedAt: true,
        waterSource: {
          select: {
            sourceCode: true,
            name: true,
            communityName: true,
            status: true,
          },
        },
        history: {
          orderBy: { createdAt: 'asc' },
          select: {
            toStatus: true,
            createdAt: true,
          },
        },
      },
    });

    if (!issue) {
      res.status(404).json({ error: 'Issue ID not found' });
      return;
    }

    res.json({ issue });
  } catch (err) {
    next(err);
  }
});
