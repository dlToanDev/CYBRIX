import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { TEST_SEED } from './helpers/seed';

describe('RBAC & service tokens (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Session;
  let staff: Session;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
  });
  afterAll(async () => app.close());

  it('không cookie → GET /users 401', async () => {
    await http().get('/api/v1/users').expect(401);
  });

  it('Staff → GET /users 403 FORBIDDEN + event ACCESS_DENIED {method, path, required}', async () => {
    const res = await http().get('/api/v1/users').set('Cookie', staff.cookies).expect(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
    const ev = await prisma.systemEvent.findFirstOrThrow({
      where: { eventType: 'ACCESS_DENIED' }, orderBy: { id: 'desc' },
    });
    expect(ev.metadata).toMatchObject({ method: 'GET', path: '/api/v1/users', required: ['users.read'] });
  });

  it('Admin → GET /users 200', async () => {
    const res = await http().get('/api/v1/users').set('Cookie', admin.cookies).expect(200);
    expect(res.body.items.map((u: { username: string }) => u.username)).toEqual(expect.arrayContaining(['admin', 'staff1']));
  });

  it('role do client gửi (header/query/body) bị bỏ qua', async () => {
    await http().get('/api/v1/users?role=ADMIN').set('Cookie', staff.cookies).set('X-Role', 'ADMIN').expect(403);
    await withSession(http().post('/api/v1/users'), staff)
      .send({ username: 'hacker', password: 'Hacker-pass-1', roleCode: 'ADMIN', role: 'ADMIN' })
      .expect(403);
  });

  it('Staff gọi GET /events → 403; Admin → 200 có nextCursor', async () => {
    await http().get('/api/v1/events').set('Cookie', staff.cookies).expect(403);
    const res = await http().get('/api/v1/events?limit=1').set('Cookie', admin.cookies).expect(200);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0]).toHaveProperty('eventType');
    expect(typeof res.body.items[0].id).toBe('string');
    expect(res.body.nextCursor).toEqual(expect.any(String));
  });

  it('GET /events với service token scope events:read → 200; query limit=0 → 422', async () => {
    const auth = `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`;
    await http().get('/api/v1/events').set('Authorization', auth).expect(200);
    await http().get('/api/v1/events?limit=0').set('Authorization', auth).expect(422);
  });

  it('SEC-06: POST /internal/ping không token → 401; token sai scope → 403; đúng scope → 200', async () => {
    await http().post('/api/v1/internal/ping').expect(401);
    await http().post('/api/v1/internal/ping').set('Authorization', `Bearer ${TEST_SEED.SEED_VISION_TOKEN}`).expect(403);
    await http().post('/api/v1/internal/ping').set('Authorization', `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`).expect(200);
  });

  it('SEC-06: token không tồn tại / đã revoke → 401', async () => {
    await http().post('/api/v1/internal/ping').set('Authorization', 'Bearer cgs_not_a_real_token').expect(401);
    await prisma.serviceToken.update({ where: { name: 'worker' }, data: { revokedAt: new Date() } });
    await http().post('/api/v1/internal/ping').set('Authorization', `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`).expect(401);
    await runSeed(prisma, TEST_SEED);
  });

  it('user đăng nhập (kể cả Admin) không gọi được route chỉ dành cho service', async () => {
    await withSession(http().post('/api/v1/internal/ping'), admin).expect(403);
  });

  it('service token không gọi được route dành cho người dùng', async () => {
    await http().get('/api/v1/users').set('Authorization', `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`).expect(403);
  });

  it('Review F2: consumer service chỉ nhận event đã "lắng" (cũ hơn horizon) để cursor không bỏ sót tx commit muộn', async () => {
    const auth = `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`;
    const fresh = await prisma.systemEvent.create({
      data: { eventId: `evt_fresh_${Date.now()}`, eventType: 'AUTH_LOGOUT', severity: 'INFO', source: 'API', actorType: 'SYSTEM', occurredAt: new Date(), metadata: {} },
    });
    const old = await prisma.systemEvent.create({
      data: { eventId: `evt_old_${Date.now()}`, eventType: 'AUTH_LOGOUT', severity: 'INFO', source: 'API', actorType: 'SYSTEM', occurredAt: new Date(Date.now() - 60_000), metadata: {} },
    });
    const svc = await http().get('/api/v1/events?eventType=AUTH_LOGOUT&limit=500').set('Authorization', auth).expect(200);
    const svcIds = svc.body.items.map((e: { eventId: string }) => e.eventId);
    expect(svcIds).toContain(old.eventId);
    expect(svcIds).not.toContain(fresh.eventId);
    const adm = await http().get(`/api/v1/events?eventType=AUTH_LOGOUT&limit=500&from=${new Date(Date.now() - 5000).toISOString()}`).set('Cookie', admin.cookies).expect(200);
    expect(adm.body.items.map((e: { eventId: string }) => e.eventId)).toContain(fresh.eventId);
  });
});
