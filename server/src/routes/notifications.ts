import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { RoleName } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { eventBus, NewIssueEventPayload } from '../utils/eventBus.js';
import { syncInspectionAlerts } from '../utils/notifications.js';

export const notificationsRouter = Router();

notificationsRouter.get('/stream', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    const rawToken =
      (typeof req.query.token === 'string' ? req.query.token : null) ||
      (authHeader?.startsWith('Bearer ') ? authHeader.slice(7).trim() : null);

    if (!rawToken) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const decoded = jwt.verify(rawToken, env.jwtSecret) as {
      sub: string;
      jti: string;
      role: RoleName;
    };

    const session = await prisma.userSession.findUnique({
      where: { tokenId: decoded.jti },
      include: {
        user: {
          select: { id: true, role: true, organizationId: true, isActive: true },
        },
      },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt < new Date() ||
      !session.user ||
      !session.user.isActive
    ) {
      res.status(401).json({ error: 'Session expired or invalid' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();
    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const user = session.user;
    const onIssueCreated = (payload: NewIssueEventPayload) => {
      if (
        user.role !== RoleName.SUPER_ADMIN &&
        user.organizationId !== payload.organizationId
      ) {
        return;
      }
      res.write(`event: issue_created\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    eventBus.on('issue_created', onIssueCreated);
    const heartbeat = setInterval(() => {
      res.write(': ping\n\n');
    }, 25000);

    req.on('close', () => {
      clearInterval(heartbeat);
      eventBus.off('issue_created', onIssueCreated);
    });
  } catch {
    if (!res.headersSent) {
      res.status(401).json({ error: 'Invalid authentication token' });
    }
  }
});

notificationsRouter.get('/', authenticate, async (req, res, next) => {
  try {
    await syncInspectionAlerts(req.user!.organizationId);

    const limit = Math.min(Number(req.query.limit || 40), 100);
    const unreadOnly = req.query.unreadOnly === 'true';

    const [notifications, unreadCount] = await Promise.all([
      prisma.notification.findMany({
        where: {
          userId: req.user!.id,
          ...(unreadOnly ? { isRead: false } : {}),
        },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
      prisma.notification.count({
        where: { userId: req.user!.id, isRead: false },
      }),
    ]);

    res.json({ notifications, unreadCount });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/:id/read', authenticate, async (req, res, next) => {
  try {
    const notification = await prisma.notification.findFirst({
      where: { id: String(req.params.id), userId: req.user!.id },
    });
    if (!notification) {
      res.status(404).json({ error: 'Notification not found' });
      return;
    }

    const updated = await prisma.notification.update({
      where: { id: notification.id },
      data: { isRead: true, readAt: new Date() },
    });
    res.json({ notification: updated });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.post('/read-all', authenticate, async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { userId: req.user!.id, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    res.json({ success: true });
  } catch (err) {
    next(err);
  }
});
