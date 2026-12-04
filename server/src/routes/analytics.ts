import { Router } from 'express';
import {
  InspectionStatus,
  IssuePriority,
  IssueStatus,
  RepairStatus,
  RoleName,
  WaterSourceStatus,
} from '@prisma/client';
import { prisma } from '../db/prisma.js';
import { authenticate, getScopedOrgId } from '../middleware/auth.js';

export const analyticsRouter = Router();

const OPEN_ISSUE_STATUSES: IssueStatus[] = [
  IssueStatus.REPORTED,
  IssueStatus.CONFIRMED,
  IssueStatus.ASSIGNED,
  IssueStatus.REPAIR_IN_PROGRESS,
];

function escapeCsv(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

analyticsRouter.get('/dashboard', authenticate, async (req, res, next) => {
  try {
    const scopedOrgId = getScopedOrgId(req, req.query.organizationId as string | undefined);
    const now = new Date();
    const next14Days = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    const orgWhere = scopedOrgId ? { organizationId: scopedOrgId } : {};

    const [
      sources,
      openIssuesCount,
      criticalIssuesCount,
      pendingRepairsCount,
      completedRepairsCount,
      upcomingInspectionsCount,
      overdueInspectionsCount,
      recentIssues,
      recentRepairs,
      recentInspections,
      communities,
    ] = await Promise.all([
      prisma.waterSource.findMany({
        where: { ...orgWhere, isArchived: false },
        select: {
          id: true,
          status: true,
          communityId: true,
          communityName: true,
          nextInspectionDate: true,
        },
      }),
      prisma.issue.count({
        where: { ...orgWhere, status: { in: OPEN_ISSUE_STATUSES } },
      }),
      prisma.issue.count({
        where: {
          ...orgWhere,
          status: { in: OPEN_ISSUE_STATUSES },
          priority: IssuePriority.CRITICAL,
        },
      }),
      prisma.repairAssignment.count({
        where: {
          ...orgWhere,
          ...(req.user!.role === RoleName.REPAIR_WORKER
            ? { assignedWorkerId: req.user!.id }
            : {}),
          status: { in: [RepairStatus.ASSIGNED, RepairStatus.IN_PROGRESS] },
        },
      }),
      prisma.repairAssignment.count({
        where: {
          ...orgWhere,
          ...(req.user!.role === RoleName.REPAIR_WORKER
            ? { assignedWorkerId: req.user!.id }
            : {}),
          status: RepairStatus.COMPLETED,
        },
      }),
      prisma.inspection.count({
        where: {
          ...orgWhere,
          status: InspectionStatus.SCHEDULED,
          scheduledDate: { gte: now, lte: next14Days },
        },
      }),
      prisma.inspection.count({
        where: {
          ...orgWhere,
          status: InspectionStatus.SCHEDULED,
          scheduledDate: { lt: now },
        },
      }),
      prisma.issue.findMany({
        where: orgWhere,
        orderBy: { reportedAt: 'desc' },
        take: 6,
        select: {
          id: true,
          issueCode: true,
          category: true,
          priority: true,
          status: true,
          reportedAt: true,
          waterSource: { select: { sourceCode: true, name: true, communityName: true } },
        },
      }),
      prisma.repairAssignment.findMany({
        where: orgWhere,
        orderBy: { updatedAt: 'desc' },
        take: 5,
        select: {
          id: true,
          repairCode: true,
          status: true,
          updatedAt: true,
          assignedWorker: { select: { fullName: true } },
          waterSource: { select: { sourceCode: true, name: true } },
        },
      }),
      prisma.inspection.findMany({
        where: orgWhere,
        orderBy: { updatedAt: 'desc' },
        take: 5,
        select: {
          id: true,
          inspectionCode: true,
          status: true,
          result: true,
          scheduledDate: true,
          completedDate: true,
          waterSource: { select: { sourceCode: true, name: true } },
        },
      }),
      prisma.community.findMany({
        where: orgWhere,
        include: {
          waterSources: {
            where: { isArchived: false },
            select: {
              id: true,
              status: true,
              _count: {
                select: {
                  issues: { where: { status: { in: OPEN_ISSUE_STATUSES } } },
                },
              },
            },
          },
        },
        orderBy: { name: 'asc' },
      }),
    ]);

    const statusCounts: Record<WaterSourceStatus, number> = {
      OPERATIONAL: 0,
      LIMITED_SERVICE: 0,
      NEEDS_INSPECTION: 0,
      UNDER_REPAIR: 0,
      OUT_OF_SERVICE: 0,
    };
    for (const s of sources) {
      statusCounts[s.status]++;
    }

    const geographicSummary = communities.map((c) => {
      const total = c.waterSources.length;
      const operational = c.waterSources.filter(
        (s) => s.status === WaterSourceStatus.OPERATIONAL
      ).length;
      const openIssues = c.waterSources.reduce((acc, s) => acc + s._count.issues, 0);
      return {
        id: c.id,
        name: c.name,
        nameHi: c.nameHi,
        nameMr: c.nameMr,
        block: c.block,
        district: c.district,
        totalSources: total,
        operationalSources: operational,
        openIssues,
      };
    });

    res.json({
      metrics: {
        totalWaterSources: sources.length,
        operationalSources: statusCounts.OPERATIONAL,
        limitedServiceSources: statusCounts.LIMITED_SERVICE,
        needsInspectionSources: statusCounts.NEEDS_INSPECTION,
        underRepairSources: statusCounts.UNDER_REPAIR,
        outOfServiceSources: statusCounts.OUT_OF_SERVICE,
        openIssues: openIssuesCount,
        criticalIssues: criticalIssuesCount,
        pendingRepairs: pendingRepairsCount,
        completedRepairs: completedRepairsCount,
        upcomingInspections: upcomingInspectionsCount,
        overdueInspections: overdueInspectionsCount,
      },
      geographicSummary,
      activityFeed: {
        recentIssues,
        recentRepairs,
        recentInspections,
      },
    });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/reports', authenticate, async (req, res, next) => {
  try {
    const scopedOrgId = getScopedOrgId(req, req.query.organizationId as string | undefined);
    const from = req.query.from ? new Date(String(req.query.from)) : new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
    const to = req.query.to ? new Date(`${String(req.query.to)}T23:59:59.999Z`) : new Date();
    const orgWhere = scopedOrgId ? { organizationId: scopedOrgId } : {};

    const [sources, issues, repairs, inspections, organizations] = await Promise.all([
      prisma.waterSource.findMany({
        where: { ...orgWhere, isArchived: false },
        select: {
          id: true,
          sourceCode: true,
          name: true,
          status: true,
          type: true,
          communityName: true,
          organizationId: true,
          lastInspectionDate: true,
          nextInspectionDate: true,
        },
      }),
      prisma.issue.findMany({
        where: {
          ...orgWhere,
          reportedAt: { gte: from, lte: to },
        },
        include: {
          waterSource: {
            select: { id: true, sourceCode: true, name: true, communityName: true },
          },
        },
        orderBy: { reportedAt: 'asc' },
      }),
      prisma.repairAssignment.findMany({
        where: {
          ...orgWhere,
          assignedAt: { gte: from, lte: to },
        },
        include: {
          records: { select: { durationMinutes: true } },
        },
      }),
      prisma.inspection.findMany({
        where: {
          ...orgWhere,
          scheduledDate: { gte: from, lte: to },
        },
        select: {
          id: true,
          status: true,
          result: true,
          scheduledDate: true,
          completedDate: true,
          organizationId: true,
        },
      }),
      prisma.organization.findMany({
        where: scopedOrgId ? { id: scopedOrgId } : undefined,
        select: { id: true, name: true, code: true },
      }),
    ]);

    // 1. Infrastructure status distribution
    const statusMap = new Map<string, number>();
    for (const s of sources) {
      statusMap.set(s.status, (statusMap.get(s.status) ?? 0) + 1);
    }
    const statusDistribution = Array.from(statusMap.entries()).map(([status, count]) => ({
      status,
      count,
    }));

    // 2. Issues by category
    const categoryMap = new Map<string, number>();
    for (const i of issues) {
      categoryMap.set(i.category, (categoryMap.get(i.category) ?? 0) + 1);
    }
    const issuesByCategory = Array.from(categoryMap.entries()).map(([category, count]) => ({
      category,
      count,
    }));

    // 3. Issues by area
    const areaMap = new Map<string, number>();
    for (const i of issues) {
      const area = i.waterSource.communityName || 'Unknown';
      areaMap.set(area, (areaMap.get(area) ?? 0) + 1);
    }
    const issuesByArea = Array.from(areaMap.entries())
      .map(([area, count]) => ({ area, count }))
      .sort((a, b) => b.count - a.count);

    // 4. Monthly issue & repair completion trends
    const monthlyMap = new Map<string, { month: string; reported: number; resolved: number; repairsCompleted: number }>();
    const ensureMonth = (d: Date) => {
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      if (!monthlyMap.has(key)) {
        monthlyMap.set(key, { month: key, reported: 0, resolved: 0, repairsCompleted: 0 });
      }
      return monthlyMap.get(key)!;
    };
    for (const i of issues) {
      ensureMonth(i.reportedAt).reported++;
      if (i.resolvedAt) ensureMonth(i.resolvedAt).resolved++;
    }
    for (const r of repairs) {
      if (r.status === RepairStatus.COMPLETED && r.completedAt) {
        ensureMonth(r.completedAt).repairsCompleted++;
      }
    }
    const monthlyTrends = Array.from(monthlyMap.values()).sort((a, b) =>
      a.month.localeCompare(b.month)
    );

    // 5. Average resolution time (hours)
    const resolvedIssues = issues.filter((i) => i.resolvedAt);
    const avgResolutionHours =
      resolvedIssues.length > 0
        ? Math.round(
            (resolvedIssues.reduce(
              (acc, i) =>
                acc +
                (i.resolvedAt!.getTime() - i.reportedAt.getTime()) / (1000 * 60 * 60),
              0
            ) /
              resolvedIssues.length) *
              10
          ) / 10
        : 0;

    // 6. Recurring failures (sources with >= 2 issues in window)
    const sourceFailMap = new Map<
      string,
      { sourceId: string; sourceCode: string; name: string; communityName: string; issueCount: number }
    >();
    for (const i of issues) {
      const curr = sourceFailMap.get(i.waterSourceId) ?? {
        sourceId: i.waterSourceId,
        sourceCode: i.waterSource.sourceCode,
        name: i.waterSource.name,
        communityName: i.waterSource.communityName,
        issueCount: 0,
      };
      curr.issueCount++;
      sourceFailMap.set(i.waterSourceId, curr);
    }
    const recurringFailures = Array.from(sourceFailMap.values())
      .filter((x) => x.issueCount >= 2)
      .sort((a, b) => b.issueCount - a.issueCount);

    // 7. Inspection compliance
    const now = new Date();
    const scheduledOrCompleted = inspections.filter(
      (i) => i.status !== InspectionStatus.CANCELLED
    );
    const completedInspections = scheduledOrCompleted.filter(
      (i) => i.status === InspectionStatus.COMPLETED
    );
    const overdueCount = scheduledOrCompleted.filter(
      (i) => i.status === InspectionStatus.SCHEDULED && i.scheduledDate < now
    ).length;
    const inspectionComplianceRate =
      scheduledOrCompleted.length > 0
        ? Math.round((completedInspections.length / scheduledOrCompleted.length) * 100)
        : 100;

    // 8. Organization performance
    const organizationPerformance = organizations.map((org) => {
      const orgSources = sources.filter((s) => s.organizationId === org.id);
      const orgIssues = issues.filter((i) => i.organizationId === org.id);
      const orgResolved = orgIssues.filter((i) => i.status === IssueStatus.RESOLVED);
      const orgIns = scheduledOrCompleted.filter((i) => i.organizationId === org.id);
      const orgInsDone = orgIns.filter((i) => i.status === InspectionStatus.COMPLETED);
      return {
        organizationId: org.id,
        name: org.name,
        code: org.code,
        totalSources: orgSources.length,
        operationalRate:
          orgSources.length > 0
            ? Math.round(
                (orgSources.filter((s) => s.status === WaterSourceStatus.OPERATIONAL)
                  .length /
                  orgSources.length) *
                  100
              )
            : 0,
        totalIssues: orgIssues.length,
        resolvedIssues: orgResolved.length,
        inspectionCompliance:
          orgIns.length > 0
            ? Math.round((orgInsDone.length / orgIns.length) * 100)
            : 100,
      };
    });

    res.json({
      range: { from: from.toISOString(), to: to.toISOString() },
      summary: {
        totalSources: sources.length,
        totalIssues: issues.length,
        resolvedIssues: resolvedIssues.length,
        avgResolutionHours,
        totalRepairs: repairs.length,
        completedRepairs: repairs.filter((r) => r.status === RepairStatus.COMPLETED).length,
        inspectionComplianceRate,
        overdueInspections: overdueCount,
      },
      statusDistribution,
      issuesByCategory,
      issuesByArea,
      monthlyTrends,
      recurringFailures,
      organizationPerformance,
    });
  } catch (err) {
    next(err);
  }
});

analyticsRouter.get('/export/csv', authenticate, async (req, res, next) => {
  try {
    const scopedOrgId = getScopedOrgId(req, req.query.organizationId as string | undefined);
    const sources = await prisma.waterSource.findMany({
      where: {
        ...(scopedOrgId ? { organizationId: scopedOrgId } : {}),
        isArchived: false,
      },
      include: {
        organization: { select: { name: true } },
        _count: {
          select: {
            issues: true,
            inspections: true,
          },
        },
      },
      orderBy: { sourceCode: 'asc' },
    });

    const headers = [
      'Source Code',
      'Name',
      'Type',
      'Status',
      'Village / Community',
      'Address',
      'Organization',
      'Latitude',
      'Longitude',
      'Last Inspection',
      'Next Inspection',
      'Total Issues',
      'Total Inspections',
    ];

    const lines = [
      headers.map(escapeCsv).join(','),
      ...sources.map((s) =>
        [
          s.sourceCode,
          s.name,
          s.type,
          s.status,
          s.communityName,
          s.address,
          s.organization.name,
          s.latitude,
          s.longitude,
          s.lastInspectionDate ? s.lastInspectionDate.toISOString().slice(0, 10) : '',
          s.nextInspectionDate ? s.nextInspectionDate.toISOString().slice(0, 10) : '',
          s._count.issues,
          s._count.inspections,
        ]
          .map(escapeCsv)
          .join(',')
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="waterwatch-infrastructure-report.csv"');
    res.send(`\uFEFF${lines.join('\r\n')}`);
  } catch (err) {
    next(err);
  }
});
