import { Router } from 'express';
import { RoleName } from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { authenticate, authorize, getScopedOrgId } from '../middleware/auth.js';
import { recordAuditLog } from '../utils/audit.js';

export const adminRouter = Router();

adminRouter.get(
  '/audit-logs',
  authenticate,
  authorize(RoleName.SUPER_ADMIN, RoleName.ORG_ADMIN),
  async (req, res, next) => {
    try {
      const scopedOrgId = getScopedOrgId(req, req.query.organizationId as string | undefined);
      const logs = await prisma.auditLog.findMany({
        where: scopedOrgId ? { organizationId: scopedOrgId } : undefined,
        include: {
          user: { select: { id: true, fullName: true, email: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 100,
      });
      res.json({ logs });
    } catch (err) {
      next(err);
    }
  }
);

adminRouter.get(
  '/backup',
  authenticate,
  authorize(RoleName.SUPER_ADMIN, RoleName.ORG_ADMIN),
  async (req, res, next) => {
    try {
      const scopedOrgId = getScopedOrgId(req, req.query.organizationId as string | undefined);
      const orgFilter = scopedOrgId ? { organizationId: scopedOrgId } : {};

      const [
        organizations,
        communities,
        waterSources,
        issues,
        repairAssignments,
        inspections,
      ] = await Promise.all([
        prisma.organization.findMany({
          where: scopedOrgId ? { id: scopedOrgId } : undefined,
        }),
        prisma.community.findMany({ where: orgFilter }),
        prisma.waterSource.findMany({ where: orgFilter, include: { photos: true } }),
        prisma.issue.findMany({
          where: orgFilter,
          include: { history: true, photos: true },
        }),
        prisma.repairAssignment.findMany({
          where: orgFilter,
          include: { records: { include: { photos: true } } },
        }),
        prisma.inspection.findMany({
          where: orgFilter,
          include: { photos: true },
        }),
      ]);

      await recordAuditLog({
        userId: req.user!.id,
        organizationId: scopedOrgId ?? null,
        action: 'DATABASE_BACKUP_EXPORTED',
        entityType: 'SYSTEM',
        entityId: scopedOrgId ?? 'ALL',
        ipAddress: req.ip,
      });

      const snapshot = {
        exportedAt: new Date().toISOString(),
        exportedBy: req.user!.email,
        scope: scopedOrgId ?? 'ALL_ORGANIZATIONS',
        counts: {
          organizations: organizations.length,
          communities: communities.length,
          waterSources: waterSources.length,
          issues: issues.length,
          repairAssignments: repairAssignments.length,
          inspections: inspections.length,
        },
        data: {
          organizations,
          communities,
          waterSources,
          issues,
          repairAssignments,
          inspections,
        },
      };

      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="waterwatch-backup-${new Date().toISOString().slice(0, 10)}.json"`
      );
      res.send(JSON.stringify(snapshot, null, 2));
    } catch (err) {
      next(err);
    }
  }
);
