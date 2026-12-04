import { NotificationType, Prisma, RoleName } from '@prisma/client';
import { prisma } from '../db/prisma.js';

export async function notifyOrgStaff(params: {
  organizationId: string;
  roles?: RoleName[];
  excludeUserId?: string;
  type: NotificationType;
  title: string;
  message: string;
  titleKey: string;
  messageKey: string;
  metadata?: Record<string, unknown>;
  entityType?: string;
  entityId?: string;
}) {
  const roles = params.roles ?? [
    RoleName.SUPER_ADMIN,
    RoleName.ORG_ADMIN,
    RoleName.COMMITTEE_MEMBER,
  ];

  const recipients = await prisma.user.findMany({
    where: {
      isActive: true,
      OR: [
        { organizationId: params.organizationId, role: { in: roles } },
        ...(roles.includes(RoleName.SUPER_ADMIN)
          ? [{ role: RoleName.SUPER_ADMIN }]
          : []),
      ],
    },
    select: { id: true },
  });

  const filtered = recipients.filter((u) => u.id !== params.excludeUserId);
  if (filtered.length === 0) return;

  await prisma.notification.createMany({
    data: filtered.map((u) => ({
      userId: u.id,
      organizationId: params.organizationId,
      type: params.type,
      title: params.title,
      message: params.message,
      titleKey: params.titleKey,
      messageKey: params.messageKey,
      metadata: (params.metadata ?? {}) as Prisma.InputJsonValue,
      entityType: params.entityType ?? null,
      entityId: params.entityId ?? null,
    })),
  });
}

export async function notifyUser(params: {
  userId: string;
  organizationId?: string | null;
  type: NotificationType;
  title: string;
  message: string;
  titleKey: string;
  messageKey: string;
  metadata?: Record<string, unknown>;
  entityType?: string;
  entityId?: string;
}) {
  await prisma.notification.create({
    data: {
      userId: params.userId,
      organizationId: params.organizationId ?? null,
      type: params.type,
      title: params.title,
      message: params.message,
      titleKey: params.titleKey,
      messageKey: params.messageKey,
      metadata: (params.metadata ?? {}) as Prisma.InputJsonValue,
      entityType: params.entityType ?? null,
      entityId: params.entityId ?? null,
    },
  });
}

export async function syncInspectionAlerts(organizationId?: string | null) {
  const now = new Date();
  const soon = new Date(now.getTime() + 48 * 60 * 60 * 1000);
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);

  const overdueInspections = await prisma.inspection.findMany({
    where: {
      ...(organizationId ? { organizationId } : {}),
      status: 'SCHEDULED',
      scheduledDate: { lt: now },
    },
    include: {
      waterSource: { select: { name: true, sourceCode: true } },
    },
    take: 25,
  });

  for (const ins of overdueInspections) {
    const existing = await prisma.notification.findFirst({
      where: {
        entityType: 'INSPECTION',
        entityId: ins.id,
        type: NotificationType.OVERDUE_INSPECTION,
        createdAt: { gte: since },
      },
      select: { id: true },
    });
    if (existing) continue;

    if (ins.inspectorId) {
      await notifyUser({
        userId: ins.inspectorId,
        organizationId: ins.organizationId,
        type: NotificationType.OVERDUE_INSPECTION,
        title: `Overdue inspection: ${ins.waterSource.sourceCode}`,
        message: `Inspection ${ins.inspectionCode} for ${ins.waterSource.name} is overdue.`,
        titleKey: 'notifications.overdueInspectionTitle',
        messageKey: 'notifications.overdueInspectionMsg',
        metadata: {
          code: ins.inspectionCode,
          sourceCode: ins.waterSource.sourceCode,
          sourceName: ins.waterSource.name,
        },
        entityType: 'INSPECTION',
        entityId: ins.id,
      });
    }

    await notifyOrgStaff({
      organizationId: ins.organizationId,
      roles: [RoleName.ORG_ADMIN, RoleName.COMMITTEE_MEMBER],
      excludeUserId: ins.inspectorId ?? undefined,
      type: NotificationType.OVERDUE_INSPECTION,
      title: `Overdue inspection: ${ins.waterSource.sourceCode}`,
      message: `Inspection ${ins.inspectionCode} for ${ins.waterSource.name} is overdue.`,
      titleKey: 'notifications.overdueInspectionTitle',
      messageKey: 'notifications.overdueInspectionMsg',
      metadata: {
        code: ins.inspectionCode,
        sourceCode: ins.waterSource.sourceCode,
        sourceName: ins.waterSource.name,
      },
      entityType: 'INSPECTION',
      entityId: ins.id,
    });
  }

  const upcomingInspections = await prisma.inspection.findMany({
    where: {
      ...(organizationId ? { organizationId } : {}),
      status: 'SCHEDULED',
      scheduledDate: { gte: now, lte: soon },
    },
    include: {
      waterSource: { select: { name: true, sourceCode: true } },
    },
    take: 25,
  });

  for (const ins of upcomingInspections) {
    const existing = await prisma.notification.findFirst({
      where: {
        entityType: 'INSPECTION',
        entityId: ins.id,
        type: NotificationType.UPCOMING_INSPECTION,
        createdAt: { gte: since },
      },
      select: { id: true },
    });
    if (existing || !ins.inspectorId) continue;

    await notifyUser({
      userId: ins.inspectorId,
      organizationId: ins.organizationId,
      type: NotificationType.UPCOMING_INSPECTION,
      title: `Upcoming inspection: ${ins.waterSource.sourceCode}`,
      message: `Inspection ${ins.inspectionCode} for ${ins.waterSource.name} is due soon.`,
      titleKey: 'notifications.upcomingInspectionTitle',
      messageKey: 'notifications.upcomingInspectionMsg',
      metadata: {
        code: ins.inspectionCode,
        sourceCode: ins.waterSource.sourceCode,
        sourceName: ins.waterSource.name,
      },
      entityType: 'INSPECTION',
      entityId: ins.id,
    });
  }
}
