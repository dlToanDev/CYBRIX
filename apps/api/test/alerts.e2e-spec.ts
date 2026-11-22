import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { TEST_SEED } from './helpers/seed';

describe('Security Alerts lifecycle (Task 5.5 / TC-08, TC-15)', () => {
  let app: INestApplication, prisma: PrismaService, admin: Session, staff: Session;
  const http = () => request(app.getHttpServer());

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

  it('POST /internal/anomalies 2 lần cùng key → 1 anomaly, 1 alert', async () => {
    const candidate = {
      rule_id: 'failed_login_burst',
      rule_version: '1.0.0',
      group_key: 'target_user|10.0.0.1',
      window_start: '2026-11-23T04:00:00Z',
      window_end: '2026-11-23T04:04:00Z',
      source_event_ids: ['fail-1', 'fail-2', 'fail-3', 'fail-4', 'fail-5'],
      severity: 'HIGH',
      summary: '5 lần đăng nhập thất bại',
      producer: 'ANALYTICS',
      score: 1,
    };

    const res1 = await http()
      .post('/api/v1/internal/anomalies')
      .set('Authorization', `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`)
      .set('Idempotency-Key', 'test-alert-idem-1')
      .send(candidate)
      .expect(201);

    const res2 = await http()
      .post('/api/v1/internal/anomalies')
      .set('Authorization', `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`)
      .set('Idempotency-Key', 'test-alert-idem-1')
      .send(candidate)
      .expect(201);

    expect(res1.body.id).toBe(res2.body.id);
    expect(res1.body.alertId).toBe(res2.body.alertId);

    const alertCount = await prisma.securityAlert.count({
      where: { alertKey: `anomaly:${res1.body.id}` },
    });
    expect(alertCount).toBe(1);
  });

  it('TC-15: Admin OPEN→INVESTIGATING→RESOLVED với note → history, audit, resolved_by/resolved_at set', async () => {
    // 1. Create an alert
    const created = await prisma.securityAlert.create({
      data: {
        alertKey: 'alert-tc-15-test',
        category: 'SECURITY',
        type: 'failed_login_burst',
        severity: 'HIGH',
        status: 'OPEN',
        entityType: 'user',
        entityId: 'admin',
        summary: 'Kiểm tra cảnh báo TC-15',
        evidence: {},
        history: {
          create: {
            fromStatus: null,
            toStatus: 'OPEN',
            actorId: 'system',
            note: 'Cảnh báo được khởi tạo',
          },
        },
      },
    });

    // 2. Transition OPEN -> INVESTIGATING
    const step1 = await withSession(http().patch(`/api/v1/security-alerts/${created.id}`), admin)
      .send({ status: 'INVESTIGATING', assignedTo: 'admin' })
      .expect(200);

    expect(step1.body.status).toBe('INVESTIGATING');
    expect(step1.body.assignedTo).toBe('admin');

    // 3. Transition INVESTIGATING -> RESOLVED with valid note >= 10 chars
    const step2 = await withSession(http().patch(`/api/v1/security-alerts/${created.id}`), admin)
      .send({ status: 'RESOLVED', note: 'Đã xác minh và giải quyết sự cố an ninh' })
      .expect(200);

    expect(step2.body.status).toBe('RESOLVED');
    expect(step2.body.resolutionNote).toBe('Đã xác minh và giải quyết sự cố an ninh');
    expect(step2.body.resolvedBy).toBeTruthy();
    expect(step2.body.resolvedAt).toBeTruthy();

    // Verify history records
    const history = await prisma.alertStatusHistory.findMany({
      where: { alertId: created.id },
      orderBy: { at: 'asc' },
    });
    expect(history.length).toBe(3); // OPEN -> INVESTIGATING -> RESOLVED
    expect(history[2].toStatus).toBe('RESOLVED');
  });

  it('RESOLVED → OPEN → 409 INVALID_TRANSITION; RESOLVED thiếu note → 422', async () => {
    const alert = await prisma.securityAlert.create({
      data: {
        alertKey: 'alert-trans-test',
        category: 'SECURITY',
        type: 'test_type',
        severity: 'MEDIUM',
        status: 'OPEN',
        entityType: 'test',
        entityId: 't1',
        summary: 'Transition test',
        evidence: {},
      },
    });

    // Missing note when resolving -> 422
    await withSession(http().patch(`/api/v1/security-alerts/${alert.id}`), admin)
      .send({ status: 'RESOLVED', note: 'ngắn' })
      .expect(422);

    // Transition OPEN -> RESOLVED with valid note
    await withSession(http().patch(`/api/v1/security-alerts/${alert.id}`), admin)
      .send({ status: 'RESOLVED', note: 'Ghi chú đầy đủ trên 10 ký tự' })
      .expect(200);

    // Terminal state: RESOLVED -> OPEN -> 409
    await withSession(http().patch(`/api/v1/security-alerts/${alert.id}`), admin)
      .send({ status: 'OPEN' })
      .expect(409);
  });

  it('Staff PATCH alert SECURITY → 403; Staff PATCH alert OPERATIONAL → 200', async () => {
    const secAlert = await prisma.securityAlert.create({
      data: {
        alertKey: 'alert-sec-perm-test',
        category: 'SECURITY',
        type: 'sensitive_test',
        severity: 'HIGH',
        status: 'OPEN',
        entityType: 'user',
        entityId: 'admin',
        summary: 'Security category alert',
        evidence: {},
      },
    });

    const opAlert = await prisma.securityAlert.create({
      data: {
        alertKey: 'alert-op-perm-test',
        category: 'OPERATIONAL',
        type: 'seat_session_mismatch',
        severity: 'LOW',
        status: 'OPEN',
        entityType: 'seat',
        entityId: 'S-01',
        summary: 'Operational seat alert',
        evidence: {},
      },
    });

    // Staff cannot PATCH SECURITY alert -> 403
    await withSession(http().patch(`/api/v1/security-alerts/${secAlert.id}`), staff)
      .send({ status: 'INVESTIGATING' })
      .expect(403);

    // Staff CAN PATCH OPERATIONAL alert -> 200
    await withSession(http().patch(`/api/v1/security-alerts/${opAlert.id}`), staff)
      .send({ status: 'INVESTIGATING' })
      .expect(200);
  });
});
