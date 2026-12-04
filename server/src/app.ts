import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { env } from './config/env.js';
import { prisma } from './db/prisma.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authRouter } from './routes/auth.js';
import { organizationsRouter } from './routes/organizations.js';
import { usersRouter } from './routes/users.js';
import { sourcesRouter } from './routes/sources.js';
import { publicRouter } from './routes/public.js';
import { issuesRouter } from './routes/issues.js';
import { repairsRouter } from './routes/repairs.js';
import { inspectionsRouter } from './routes/inspections.js';
import { analyticsRouter } from './routes/analytics.js';
import { notificationsRouter } from './routes/notifications.js';
import { filesRouter } from './routes/files.js';
import { adminRouter } from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );
  app.use(
    cors({
      origin: true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`;
      res.json({
        status: 'ok',
        service: 'WaterWatch API',
        database: 'connected',
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      res.status(503).json({
        status: 'error',
        database: 'disconnected',
        error: err instanceof Error ? err.message : 'Database check failed',
      });
    }
  });

  app.get('/api/docs', (_req, res) => {
    res.json({
      name: 'WaterWatch REST API',
      version: '1.0.0',
      endpoints: {
        auth: ['/api/auth/login', '/api/auth/logout', '/api/auth/me', '/api/auth/profile', '/api/auth/sessions', '/api/auth/password-reset/request', '/api/auth/password-reset/confirm'],
        public: ['/api/public/sources/:sourceCode', '/api/public/reports', '/api/public/issues/:issueCode/status'],
        sources: ['/api/sources', '/api/sources/:idOrCode', '/api/sources/:id/qr', '/api/sources/:id/photos', '/api/sources/:id/archive', '/api/sources/:id/restore'],
        issues: ['/api/issues', '/api/issues/export/csv', '/api/issues/:id', '/api/issues/:id/assign-repair'],
        repairs: ['/api/repairs', '/api/repairs/:id', '/api/repairs/:id/start', '/api/repairs/:id/complete'],
        inspections: ['/api/inspections', '/api/inspections/:id', '/api/inspections/:id/complete', '/api/inspections/record-ad-hoc'],
        analytics: ['/api/analytics/dashboard', '/api/analytics/reports', '/api/analytics/export/csv'],
        organizations: ['/api/organizations', '/api/organizations/communities/list', '/api/organizations/communities'],
        users: ['/api/users', '/api/users/roles'],
        notifications: ['/api/notifications', '/api/notifications/:id/read', '/api/notifications/read-all'],
        admin: ['/api/admin/audit-logs', '/api/admin/backup'],
      },
    });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/organizations', organizationsRouter);
  app.use('/api/users', usersRouter);
  app.use('/api/sources', sourcesRouter);
  app.use('/api/public', publicRouter);
  app.use('/api/issues', issuesRouter);
  app.use('/api/repairs', repairsRouter);
  app.use('/api/inspections', inspectionsRouter);
  app.use('/api/analytics', analyticsRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/files', filesRouter);
  app.use('/api/admin', adminRouter);

  // Serve built frontend in production when client/dist exists
  const candidateDists = [
    path.resolve(__dirname, '../../client/dist'),
    path.resolve(__dirname, '../../../client/dist'),
  ];
  const clientDist = candidateDists.find((p) => fs.existsSync(p));
  if (clientDist) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  app.use(errorHandler);
  return app;
}
