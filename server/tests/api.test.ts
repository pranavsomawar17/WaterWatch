import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import {
  startEmbeddedPostgresIfNeeded,
  stopEmbeddedPostgres,
} from '../src/db/localPostgres.js';
import { prisma } from '../src/db/prisma.js';

const app = createApp();

let adminToken = '';
let workerToken = '';
let inspectorToken = '';
let bhimaAdminToken = '';
let createdSourceId = '';
let createdSourceCode = '';
let createdIssueId = '';
let createdIssueCode = '';
let createdRepairId = '';
let createdInspectionId = '';

beforeAll(async () => {
  await startEmbeddedPostgresIfNeeded();
  await prisma.$connect();

  const [adminRes, workerRes, inspectorRes, bhimaRes] = await Promise.all([
    request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@waterwatch.org', password: 'WaterWatch@2026' }),
    request(app)
      .post('/api/auth/login')
      .send({ email: 'worker@waterwatch.org', password: 'WaterWatch@2026' }),
    request(app)
      .post('/api/auth/login')
      .send({ email: 'inspector@waterwatch.org', password: 'WaterWatch@2026' }),
    request(app)
      .post('/api/auth/login')
      .send({ email: 'bhima.admin@waterwatch.org', password: 'WaterWatch@2026' }),
  ]);

  adminToken = adminRes.body.token;
  workerToken = workerRes.body.token;
  inspectorToken = inspectorRes.body.token;
  bhimaAdminToken = bhimaRes.body.token;
}, 30000);

afterAll(async () => {
  // Clean up test records so the seeded database stays clean
  if (createdInspectionId) {
    await prisma.inspection.deleteMany({ where: { id: createdInspectionId } });
  }
  if (createdRepairId) {
    await prisma.repairAssignment.deleteMany({ where: { id: createdRepairId } });
  }
  if (createdIssueId) {
    await prisma.issue.deleteMany({ where: { id: createdIssueId } });
  }
  if (createdSourceId) {
    await prisma.waterSource.deleteMany({ where: { id: createdSourceId } });
  }
  await prisma.$disconnect();
  await stopEmbeddedPostgres();
}, 30000);

describe('WaterWatch Full-Stack PostgreSQL API', () => {
  it('verifies health check and PostgreSQL connectivity', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.database).toBe('connected');
  });

  it('rejects invalid login and revokes session on logout', async () => {
    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@waterwatch.org', password: 'WrongPassword!' });
    expect(bad.status).toBe(401);

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'committee@waterwatch.org', password: 'WaterWatch@2026' });
    expect(login.status).toBe(200);
    const tempToken = login.body.token;

    const meBefore = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tempToken}`);
    expect(meBefore.status).toBe(200);

    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${tempToken}`);
    expect(logoutRes.status).toBe(200);

    const meAfter = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tempToken}`);
    expect(meAfter.status).toBe(401);
  });

  it('creates a water source, generates QR, and enforces organization isolation', async () => {
    const createRes = await request(app)
      .post('/api/sources')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Automated Test Borehole',
        type: 'BOREHOLE',
        description: 'Integration test water point',
        address: 'Test Hamlet Lane',
        communityName: 'Deogaon',
        latitude: 19.849,
        longitude: 73.995,
        status: 'OPERATIONAL',
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.source.sourceCode).toMatch(/^WW-\d{5}$/);
    createdSourceId = createRes.body.source.id;
    createdSourceCode = createRes.body.source.sourceCode;

    const qrRes = await request(app)
      .get(`/api/sources/${createdSourceId}/qr`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(qrRes.status).toBe(200);
    expect(qrRes.body.pngDataUrl).toContain('data:image/png;base64');
    expect(qrRes.body.svg).toContain('<svg');

    // Cross-org isolation check
    const crossOrg = await request(app)
      .get(`/api/sources/${createdSourceCode}`)
      .set('Authorization', `Bearer ${bhimaAdminToken}`);
    expect(crossOrg.status).toBe(403);
  });

  it('handles public QR lookups (active, invalid, archived) and deduplicates offline public reports', async () => {
    const activePublic = await request(app).get(`/api/public/sources/${createdSourceCode}`);
    expect(activePublic.status).toBe(200);
    expect(activePublic.body.source.sourceCode).toBe(createdSourceCode);

    const missingPublic = await request(app).get('/api/public/sources/WW-99999');
    expect(missingPublic.status).toBe(404);
    expect(missingPublic.body.code).toBe('SOURCE_NOT_FOUND');

    const archivedPublic = await request(app).get('/api/public/sources/WW-00010');
    expect(archivedPublic.status).toBe(410);
    expect(archivedPublic.body.code).toBe('SOURCE_ARCHIVED');

    // Honeypot spam block
    const spamRes = await request(app).post('/api/public/reports').send({
      sourceCode: createdSourceCode,
      category: 'LEAK',
      website: 'https://spam-link.example',
    });
    expect(spamRes.status).toBe(400);

    // Public report submission with clientMutationId
    const clientMutationId = `test-mut-${Date.now()}`;
    const report1 = await request(app).post('/api/public/reports').send({
      sourceCode: createdSourceCode,
      category: 'NO_WATER',
      description: 'Pump dry since morning',
      reporterName: 'Village Resident',
      clientMutationId,
    });
    expect(report1.status).toBe(201);
    createdIssueId = report1.body.issue.id;
    createdIssueCode = report1.body.issue.issueCode;
    expect(createdIssueCode).toMatch(/^ISS-\d{4}-\d{4}$/);

    // Duplicate retry via offline queue must deduplicate cleanly
    const reportRetry = await request(app).post('/api/public/reports').send({
      sourceCode: createdSourceCode,
      category: 'NO_WATER',
      description: 'Pump dry since morning',
      clientMutationId,
    });
    expect(reportRetry.status).toBe(200);
    expect(reportRetry.body.deduplicated).toBe(true);
    expect(reportRetry.body.issue.issueCode).toBe(createdIssueCode);
  });

  it('executes issue assignment, repair conflict resolution, and completion updating water source status', async () => {
    const workersRes = await request(app)
      .get('/api/users?role=REPAIR_WORKER&activeOnly=true')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(workersRes.status).toBe(200);
    const workerId = workersRes.body.users[0].id;

    const assignRes = await request(app)
      .post(`/api/issues/${createdIssueId}/assign-repair`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ workerId, priority: 'CRITICAL', notes: 'Urgent borehole fix' });
    expect(assignRes.status).toBe(201);
    createdRepairId = assignRes.body.assignment.id;

    // Worker starts repair
    const startRes = await request(app)
      .post(`/api/repairs/${createdRepairId}/start`)
      .set('Authorization', `Bearer ${workerToken}`)
      .send({ notes: 'On site' });
    expect(startRes.status).toBe(200);

    // Stale offline timestamp triggers 409 Conflict
    const conflictRes = await request(app)
      .post(`/api/repairs/${createdRepairId}/complete`)
      .set('Authorization', `Bearer ${workerToken}`)
      .send({
        workDescription: 'Replaced faulty starter capacitor',
        outcome: 'COMPLETED',
        expectedUpdatedAt: '2020-01-01T00:00:00.000Z',
      });
    expect(conflictRes.status).toBe(409);
    expect(conflictRes.body.code).toBe('CONFLICT');

    // Resolve conflict with forceOverwrite
    const completeRes = await request(app)
      .post(`/api/repairs/${createdRepairId}/complete`)
      .set('Authorization', `Bearer ${workerToken}`)
      .send({
        workDescription: 'Replaced faulty starter capacitor',
        materialsUsed: '50uF capacitor',
        resolutionNotes: 'Water flow restored',
        outcome: 'COMPLETED',
        resultingSourceStatus: 'OPERATIONAL',
        expectedUpdatedAt: '2020-01-01T00:00:00.000Z',
        forceOverwrite: true,
      });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.repair.status).toBe('COMPLETED');

    const issueDetail = await request(app)
      .get(`/api/issues/${createdIssueId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(issueDetail.body.issue.status).toBe('RESOLVED');
    expect(issueDetail.body.issue.history.length).toBeGreaterThanOrEqual(4);
  });

  it('schedules and completes an inspection updating lastInspectionDate', async () => {
    const schedRes = await request(app)
      .post('/api/inspections')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        waterSourceId: createdSourceId,
        scheduledDate: new Date().toISOString().slice(0, 10),
        observations: 'Routine post-repair check',
      });
    expect(schedRes.status).toBe(201);
    createdInspectionId = schedRes.body.inspection.id;

    const compRes = await request(app)
      .post(`/api/inspections/${createdInspectionId}/complete`)
      .set('Authorization', `Bearer ${inspectorToken}`)
      .send({
        result: 'SATISFACTORY',
        sourceCondition: 'OPERATIONAL',
        observations: 'Clear water and intact platform',
        checklist: { structureIntact: true, waterClarityGood: true },
      });
    expect(compRes.status).toBe(200);
    expect(compRes.body.inspection.status).toBe('COMPLETED');
  });

  it('computes real database analytics, exports CSV with UTF-8 BOM, and exports JSON backup', async () => {
    const dashRes = await request(app)
      .get('/api/analytics/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.metrics.totalWaterSources).toBeGreaterThan(0);

    const repRes = await request(app)
      .get('/api/analytics/reports')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(repRes.status).toBe(200);
    expect(repRes.body.statusDistribution.length).toBeGreaterThan(0);

    const csvRes = await request(app)
      .get('/api/issues/export/csv')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text.startsWith('\uFEFFIssue ID,')).toBe(true);

    const backupRes = await request(app)
      .get('/api/admin/backup')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(backupRes.status).toBe(200);
    const parsed = JSON.parse(backupRes.text);
    expect(parsed.counts.waterSources).toBeGreaterThan(0);
  });

  it('rejects unauthenticated access to live SSE notification stream', async () => {
    const res = await request(app).get('/api/notifications/stream');
    expect(res.status).toBe(401);
  });
});
