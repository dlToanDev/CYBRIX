import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session } from './helpers/auth';
import { TEST_SEED } from './helpers/seed';

describe('Analytics Overview API (Task 5.5 / UC-E03)', () => {
  let app: INestApplication, prisma: PrismaService, admin: Session, staff: Session;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);

    // Seed some test system events
    await prisma.systemEvent.createMany({
      data: [
        {
          eventId: 'test_evt_login_fail_1',
          eventType: 'AUTH_LOGIN_FAILED',
          severity: 'LOW',
          source: 'SIMULATED',
          actorId: 'test_user_secret',
          actorType: 'USER',
          occurredAt: new Date(),
          metadata: { username: 'test_user_secret', ip: '192.168.1.50' },
        },
        {
          eventId: 'test_evt_login_fail_2',
          eventType: 'AUTH_LOGIN_FAILED',
          severity: 'LOW',
          source: 'SIMULATED',
          actorId: 'test_user_secret',
          actorType: 'USER',
          occurredAt: new Date(),
          metadata: { username: 'test_user_secret', ip: '192.168.1.50' },
        },
        {
          eventId: 'test_evt_denied_1',
          eventType: 'ACCESS_DENIED',
          severity: 'MEDIUM',
          source: 'SIMULATED',
          actorId: 'test_user_secret',
          actorType: 'USER',
          occurredAt: new Date(),
          metadata: {},
        },
      ],
      skipDuplicates: true,
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('restricts overview to analytics.read permission (Staff 403, Admin 200)', async () => {
    await http().get('/api/v1/analytics/overview').expect(401);

    await http()
      .get('/api/v1/analytics/overview')
      .set('Cookie', staff.cookies)
      .expect(403);

    const res = await http()
      .get('/api/v1/analytics/overview')
      .set('Cookie', admin.cookies)
      .expect(200);

    expect(res.body).toHaveProperty('kpis');
    expect(res.body.kpis).toHaveProperty('activeSessions');
    expect(res.body.kpis).toHaveProperty('loginFailures');
    expect(res.body.kpis).toHaveProperty('openAlerts');
    expect(res.body.kpis).toHaveProperty('deniedRatio');
    expect(res.body.kpis).toHaveProperty('seatMismatches');
    expect(res.body).toHaveProperty('eventsByHour');
    expect(res.body).toHaveProperty('loginFailureHistogram');
    expect(res.body).toHaveProperty('topAccounts');
    expect(res.body).toHaveProperty('alertResolution');
    expect(res.body).toHaveProperty('isSimulatedIncluded');
  });

  it('rejects date range exceeding 31 days with 422', async () => {
    const from = new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString();
    const to = new Date().toISOString();

    const res = await http()
      .get(`/api/v1/analytics/overview?from=${from}&to=${to}`)
      .set('Cookie', admin.cookies)
      .expect(422);

    expect(res.body.error.message).toMatch(/31 ngày/);
  });

  it('masks top accounts so raw usernames are never returned', async () => {
    const res = await http()
      .get('/api/v1/analytics/overview')
      .set('Cookie', admin.cookies)
      .expect(200);

    const accounts = res.body.topAccounts;
    expect(Array.isArray(accounts)).toBe(true);
    for (const acc of accounts) {
      expect(acc.masked).not.toBe('test_user_secret');
      expect(acc.masked).toMatch(/\*+/); // Contains asterisks
    }
  });
});
