import mongoose from 'mongoose';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { Incident } from '../src/models/Incident.js';
import { Runbook } from '../src/models/Runbook.js';

const app = createApp();

describe('OpsPulse API Integration Tests', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await connectDB(process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/opspulse_test');
  });

  beforeEach(async () => {
    await Promise.all([
      Incident.deleteMany({}),
      Runbook.deleteMany({}),
      mongoose.connection.collection('counters').deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      Incident.deleteMany({}),
      Runbook.deleteMany({}),
      mongoose.connection.collection('counters').deleteMany({}),
    ]);
    await disconnectDB();
  });

  it('GET /api/health confirms MongoDB connection', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database).toBe('connected');
  });

  it('validates and manages Runbook CRUD lifecycle', async () => {
    const badRes = await request(app).post('/api/runbooks').send({ title: 'ab' });
    expect(badRes.status).toBe(400);
    expect(badRes.body.error.details.length).toBeGreaterThan(0);

    const createRes = await request(app).post('/api/runbooks').send({
      title: 'Gateway 502 Recovery',
      service: 'api-gateway',
      severity: 'CRITICAL',
      summary: 'Mitigate elevated 502 responses on ingress pods.',
      steps: ['Check pod readiness', 'Rollback latest release'],
      rollbackCommand: 'kubectl rollout undo deployment/api-gateway',
      tags: ['gateway', '502'],
    });

    expect(createRes.status).toBe(201);
    const rbId = createRes.body.data._id;

    const listRes = await request(app).get('/api/runbooks?service=api-gateway');
    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0].title).toBe('Gateway 502 Recovery');

    const patchRes = await request(app).patch(`/api/runbooks/${rbId}`).send({ owner: 'SRE Core' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.owner).toBe('SRE Core');
  });

  it('enforces incident validation, status transitions, MTTR, and metrics aggregation', async () => {
    const rbRes = await request(app).post('/api/runbooks').send({
      title: 'DB Failover Runbook',
      service: 'billing-db',
      severity: 'HIGH',
      summary: 'Recover primary database connection saturation.',
      steps: ['Inspect active queries', 'Throttle batch jobs'],
    });
    const runbookId = rbRes.body.data._id;

    // Nonexistent runbook ID should return 404
    const missingRbRes = await request(app).post('/api/incidents').send({
      title: 'DB connection spike',
      description: 'Connection pool exhausted in billing-db cluster.',
      service: 'billing-db',
      runbook: new mongoose.Types.ObjectId().toString(),
    });
    expect(missingRbRes.status).toBe(404);

    // Create valid incident
    const createRes = await request(app).post('/api/incidents').send({
      title: 'DB connection saturation',
      description: 'Connection pool reached 100% capacity on primary billing node.',
      service: 'billing-db',
      environment: 'production',
      severity: 'CRITICAL',
      assignee: 'Karthik K',
      runbook: runbookId,
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.incidentKey).toBe('INC-0001');
    expect(createRes.body.data.status).toBe('OPEN');
    expect(createRes.body.data.runbook.title).toBe('DB Failover Runbook');

    const incId = createRes.body.data._id;

    // Resolving without resolutionNotes must fail validation
    const resolveNoNotes = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .send({ status: 'RESOLVED' });
    expect(resolveNoNotes.status).toBe(400);

    // Valid transitions: OPEN -> MITIGATED -> check invalid MITIGATED -> OPEN -> valid MITIGATED -> RESOLVED
    const mitigateRes = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .send({ status: 'MITIGATED', note: 'Throttled batch job workers' });
    expect(mitigateRes.status).toBe(200);
    expect(mitigateRes.body.data.status).toBe('MITIGATED');

    const invalidBacktrack = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .send({ status: 'OPEN' });
    expect(invalidBacktrack.status).toBe(400);

    const resolveRes = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .send({
        status: 'RESOLVED',
        rootCause: 'Missing connection timeout on worker pool',
        resolutionNotes: 'Set idleTimeoutMS=10000 and verified pool stability.',
      });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.status).toBe('RESOLVED');
    expect(resolveRes.body.data.mttrMinutes).toBeTypeOf('number');

    // Add timeline note
    const noteRes = await request(app)
      .post(`/api/incidents/${incId}/notes`)
      .send({ note: 'Published post-mortem summary', actor: 'Karthik K' });
    expect(noteRes.status).toBe(201);
    expect(noteRes.body.data.timeline.length).toBeGreaterThanOrEqual(4);

    // Verify metrics aggregation
    const metricsRes = await request(app).get('/api/incidents/metrics');
    expect(metricsRes.status).toBe(200);
    expect(metricsRes.body.data.totalIncidents).toBe(1);
    expect(metricsRes.body.data.resolvedIncidents).toBe(1);
    expect(metricsRes.body.data.resolutionRate).toBe(100);
    expect(metricsRes.body.data.totalRunbooks).toBe(1);

    // Deleting runbook detaches reference on incident
    const delRbRes = await request(app).delete(`/api/runbooks/${runbookId}`);
    expect(delRbRes.status).toBe(200);

    const incAfterDel = await request(app).get(`/api/incidents/${incId}`);
    expect(incAfterDel.status).toBe(200);
    expect(incAfterDel.body.data.runbook).toBeNull();
  });

  it('handles reopening resolved incidents, regex-safe search, assignee reset, and deletion', async () => {
    const createRes = await request(app).post('/api/incidents').send({
      title: 'Auth token timeout (region-1)',
      description: 'Token verification latency exceeded 2s threshold.',
      service: 'auth-service',
      environment: 'staging',
      severity: 'HIGH',
      assignee: 'Karthik K',
    });
    expect(createRes.status).toBe(201);
    const incId = createRes.body.data._id;

    // Resolve directly from OPEN
    const resolved = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .send({
        status: 'RESOLVED',
        resolutionNotes: 'Restarted token cache nodes and verified latency.',
      });
    expect(resolved.status).toBe(200);
    expect(resolved.body.data.resolvedAt).toBeTruthy();
    expect(resolved.body.data.mttrMinutes).toBeTypeOf('number');

    // Reopen RESOLVED -> INVESTIGATING (even when investigatedAt was null) must clear MTTR
    const reopened = await request(app)
      .patch(`/api/incidents/${incId}/status`)
      .send({ status: 'INVESTIGATING', note: 'Regression detected in canary' });
    expect(reopened.status).toBe(200);
    expect(reopened.body.data.investigatedAt).toBeTruthy();
    expect(reopened.body.data.resolvedAt).toBeNull();
    expect(reopened.body.data.mttrMinutes).toBeNull();

    // Clearing assignee normalizes to Unassigned
    const updated = await request(app).patch(`/api/incidents/${incId}`).send({ assignee: '' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.assignee).toBe('Unassigned');

    // Regex special characters in search do not throw
    const searchRes = await request(app).get('/api/incidents?search=(region-1)');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);

    // Delete incident and confirm 404 afterwards
    const delRes = await request(app).delete(`/api/incidents/${incId}`);
    expect(delRes.status).toBe(200);

    const afterDel = await request(app).get(`/api/incidents/${incId}`);
    expect(afterDel.status).toBe(404);
  });

  it('verifies incident pagination, multi-filter querying, and empty update body validation', async () => {
    const createRes = await request(app).post('/api/incidents').send({
      title: 'Pagination Test Incident',
      description: 'Testing pagination and filtering features',
      service: 'test-service',
      environment: 'production',
      severity: 'MEDIUM',
      assignee: 'Test User',
    });
    expect(createRes.status).toBe(201);
    const incId1 = createRes.body.data._id;

    // Create second incident
    const createRes2 = await request(app).post('/api/incidents').send({
      title: 'Second Test Incident',
      description: 'Another test incident',
      service: 'test-service',
      environment: 'staging',
      severity: 'HIGH',
      assignee: 'Test User 2',
    });
    expect(createRes2.status).toBe(201);
    const incId2 = createRes2.body.data._id;

    // Create third incident
    const createRes3 = await request(app).post('/api/incidents').send({
      title: 'Third Test Incident',
      description: 'Third test incident',
      service: 'test-service',
      environment: 'development',
      severity: 'LOW',
      assignee: 'Test User',
    });
    expect(createRes3.status).toBe(201);
    const incId3 = createRes3.body.data._id;

    // Test pagination: 1 item per page, page 1 should show newest incident (createdAt: -1 sort)
    const page1 = await request(app)
      .get('/api/incidents')
      .query({ page: 1, limit: 1 })
      .expect(200);
    expect(page1.body.data).toHaveLength(1);
    expect(page1.body.data[0].title).toBe('Third Test Incident');

    // Test pagination: page 2 should show middle incident
    const page2 = await request(app)
      .get('/api/incidents')
      .query({ page: 2, limit: 1 })
      .expect(200);
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.data[0].title).toBe('Second Test Incident');

    // Test pagination: page 3 should show oldest incident
    const page3 = await request(app)
      .get('/api/incidents')
      .query({ page: 3, limit: 1 })
      .expect(200);
    expect(page3.body.data).toHaveLength(1);
    expect(page3.body.data[0].title).toBe('Pagination Test Incident');

    // Test multi-filter: severity + environment
    const multiFilter = await request(app)
      .get('/api/incidents')
      .query({ severity: 'MEDIUM', environment: 'production' })
      .expect(200);
    expect(multiFilter.body.data).toHaveLength(1);
    expect(multiFilter.body.data[0].title).toBe('Pagination Test Incident');

    // Test multi-filter: severity + environment with no matches
    const noMatches = await request(app)
      .get('/api/incidents')
      .query({ severity: 'CRITICAL', environment: 'production' })
      .expect(200);
    expect(noMatches.body.data).toHaveLength(0);

    // Test empty update body returns 400
    const emptyUpdate = await request(app)
      .patch(`/api/incidents/${incId1}`)
      .send({})
      .expect(400);

    // Verify the response indicates validation error
    expect(emptyUpdate.body.error).toBeDefined();
    expect(emptyUpdate.body.error.details).toBeDefined();
    expect(emptyUpdate.body.error.details.length).toBeGreaterThan(0);
  });

  it('handles malformed ObjectIds and unknown routes cleanly', async () => {
    const badIdRes = await request(app).get('/api/incidents/not-a-valid-id');
    expect(badIdRes.status).toBe(400);

    const notFoundRes = await request(app).get('/api/does-not-exist');
    expect(notFoundRes.status).toBe(404);
  });
});
