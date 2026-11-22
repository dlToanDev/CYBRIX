import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session } from './helpers/auth';
import { TEST_SEED } from './helpers/seed';
describe('Automation and minimal anomaly ingestion (Phase 4 integration)', () => {
  let app: INestApplication, prisma: PrismaService, admin: Session, staff: Session;
  const http = () => request(app.getHttpServer());
  const worker = () =>
    http().post('/api/v1/automation/runs').set('Authorization', `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`);
  const startedAt = new Date().toISOString();
  const run = {
    scriptName: 'collect-logs',
    runKey: 'test-automation-001',
    startedAt,
    status: 'RUNNING',
    host: 'test-host',
  };
  const candidate = {
    rule_id: 'failed_login_burst',
    rule_version: '1.0.0',
    group_key: 'admin|127.0.0.1',
    window_start: '2026-11-23T03:00:00Z',
    window_end: '2026-11-23T03:04:00Z',
    source_event_ids: ['test-fail-1', 'test-fail-2', 'test-fail-3', 'test-fail-4', 'test-fail-5'],
    severity: 'HIGH',
    summary: 'Cần kiểm tra đăng nhập thất bại',
    producer: 'WORKER',
    score: 1,
  };
  const anomaly = (key: string, body: unknown = candidate) =>
    http()
      .post('/api/v1/internal/anomalies')
      .set('Authorization', `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`)
      .set('Idempotency-Key', key)
      .send(body);
  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
  });
  afterAll(async () => {
    await app?.close();
  });
  it('restricts run writes to service scope and list to Admin or worker', async () => {
    await http().post('/api/v1/automation/runs').send(run).expect(401);
    await http()
      .post('/api/v1/automation/runs')
      .set('Authorization', `Bearer ${TEST_SEED.SEED_VISION_TOKEN}`)
      .send(run)
      .expect(403);
    await http().get('/api/v1/automation/runs').set('Cookie', staff.cookies).expect(403);
  });
  it('upserts same run_key, terminal state cannot regress, emits exactly one start/end event', async () => {
    const first = await worker().send(run).expect(201);
    await worker()
      .send({ ...run, status: 'SUCCEEDED', processedCount: 100, finishedAt: new Date().toISOString() })
      .expect(201);
    await worker().send(run).expect(201);
    expect(await prisma.scriptRun.count({ where: { runKey: run.runKey } })).toBe(1);
    expect(await prisma.scriptRun.findUnique({ where: { runKey: run.runKey } })).toMatchObject({
      status: 'SUCCEEDED',
      processedCount: 100,
    });
    expect(
      await prisma.systemEvent.count({ where: { entityId: first.body.id, eventType: 'SCRIPT_STARTED' } }),
    ).toBe(1);
    expect(
      await prisma.systemEvent.count({ where: { entityId: first.body.id, eventType: 'SCRIPT_COMPLETED' } }),
    ).toBe(1);
    const list = await http()
      .get('/api/v1/automation/runs?scriptName=collect-logs&status=SUCCEEDED')
      .set('Cookie', admin.cookies)
      .expect(200);
    expect(list.body.items[0].id).toBe(first.body.id);
    await worker()
      .send({ ...run, scriptName: 'other' })
      .expect(422);
    await worker()
      .send({ ...run, runKey: 'bad-finish', status: 'FAILED', finishedAt: '2020-01-01T00:00:00Z' })
      .expect(422);
  });
  it('concurrent upserts and error summaries redact secrets', async () => {
    const body = {
      ...run,
      runKey: 'failed-concurrent',
      status: 'FAILED',
      finishedAt: new Date().toISOString(),
      errorSummary: 'Bearer topsecret rtsp://user:topsecret@host/ password=topsecret',
      metadata: { eventType: 'SERVICE_UNHEALTHY', token: 'topsecret' },
    };
    const results = await Promise.all([worker().send(body).expect(201), worker().send(body).expect(201)]);
    expect(results[0].body.id).toBe(results[1].body.id);
    expect(JSON.stringify(results[0].body)).not.toContain('topsecret');
    expect(
      await prisma.systemEvent.count({
        where: { entityId: results[0].body.id, eventType: 'SERVICE_UNHEALTHY' },
      }),
    ).toBe(1);
  });
  it('posts anomaly once and creates a deduplicated alert; key reuse is rejected', async () => {
    const first = await anomaly('anomaly-test-key-001').expect(201);
    expect((await anomaly('anomaly-test-key-001').expect(201)).body).toEqual(first.body);
    expect((await anomaly('anomaly-test-key-002').expect(201)).body).toEqual(first.body);
    await anomaly('anomaly-test-key-001', { ...candidate, summary: 'different' }).expect(422);
    expect(await prisma.securityAlert.count({ where: { anomalyId: first.body.id } })).toBe(1);
    const listed = await http()
      .get('/api/v1/security-alerts?status=OPEN')
      .set('Authorization', `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`)
      .expect(200);
    expect(listed.body.items.some((a: { id: string }) => a.id === first.body.alertId)).toBe(true);
    const staffList = await http().get('/api/v1/security-alerts').set('Cookie', staff.cookies).expect(200);
    expect(staffList.body.items.every((a: { category: string }) => a.category === 'OPERATIONAL')).toBe(true);
    await http()
      .get(`/api/v1/security-alerts/${first.body.alertId}`)
      .set('Cookie', staff.cookies)
      .expect(404);
    const dashboard = await http().get('/api/v1/dashboard/summary').set('Cookie', admin.cookies).expect(200);
    expect(dashboard.body.openAlerts).toBeGreaterThan(0);
  });
  it('validates candidate schema and service isolation', async () => {
    await anomaly('anomaly-invalid-1', { ...candidate, source_event_ids: [] }).expect(422);
    await anomaly('anomaly-invalid-2', { ...candidate, window_end: '2020-01-01T00:00:00Z' }).expect(422);
    await http()
      .post('/api/v1/internal/anomalies')
      .set('Authorization', `Bearer ${TEST_SEED.SEED_VISION_TOKEN}`)
      .set('Idempotency-Key', 'anomaly-invalid-3')
      .send(candidate)
      .expect(403);
  });
  it('review F1: quoted errors, nested diagnostics and alert summaries never retain worker credentials', async () => {
    const secret = 'REVIEW_ONLY_PASSWORD';
    const r = await worker()
      .send({
        ...run,
        runKey: 'redaction-review-case',
        status: 'FAILED',
        finishedAt: new Date().toISOString(),
        errorSummary: JSON.stringify({ password: secret, access_token: secret }),
        metadata: {
          eventType: 'SERVICE_UNHEALTHY',
          results: [
            {
              detail: `connect postgresql://user:${secret}@db/app`,
              nested: [`password="${secret}"`, `Bearer ${secret}`],
            },
          ],
        },
      })
      .expect(201);
    expect(JSON.stringify(r.body)).not.toContain(secret);
    const stored = await prisma.scriptRun.findUniqueOrThrow({ where: { id: r.body.id } });
    const events = await prisma.systemEvent.findMany({ where: { entityId: r.body.id } });
    expect(
      JSON.stringify([stored, ...events], (_, v) => (typeof v === 'bigint' ? String(v) : v)),
    ).not.toContain(secret);
    const result = await anomaly('anomaly-redaction-review', {
      ...candidate,
      rule_id: 'seat_session_mismatch',
      group_key: 'redaction-case',
      summary: `Investigate password=${secret}`,
    }).expect(201);
    const alert = await http()
      .get(`/api/v1/security-alerts/${result.body.alertId}`)
      .set('Cookie', staff.cookies)
      .expect(200);
    expect(JSON.stringify(alert.body)).not.toContain(secret);
    expect(
      (await prisma.anomalyResult.findUniqueOrThrow({ where: { id: result.body.id } })).summary,
    ).not.toContain(secret);
  });
});
