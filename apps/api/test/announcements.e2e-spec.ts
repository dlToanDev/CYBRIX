import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { Clock } from '../src/common/clock';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { TEST_SEED } from './helpers/seed';

describe('Scheduled promotional announcements', () => {
  let app: INestApplication;
  let db: PrismaService;
  let staff: Session;
  let customer: Session;
  let other: Session;
  const http = () => request(app.getHttpServer());
  const get = (path: string, actor: Session) =>
    withSession(http().get(`/api/v1/announcements${path}`), actor);
  const post = (path: string, actor: Session, body: object) =>
    withSession(http().post(`/api/v1/announcements${path}`), actor).send(body);
  const notice = (overrides: object = {}) => ({
    title: 'Ưu đãi hội viên',
    content: 'Tặng thêm 20% giờ chơi',
    enabled: true,
    ...overrides,
  });
  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(PrismaService);
    await runSeed(db, TEST_SEED);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    customer = await loginAs(app, 'customer01', TEST_SEED.SEED_CUSTOMER_PASSWORD);
    other = await loginAs(app, 'customer02', TEST_SEED.SEED_CUSTOMER_PASSWORD);
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => app?.close());

  it('enforces management permissions, authentication and CSRF; rejects invalid content and schedules', async () => {
    await http().get('/api/v1/announcements/active').expect(401);
    await get('', customer).expect(403);
    await post('', customer, notice()).expect(403);
    await withSession(http().put(`/api/v1/announcements/${randomUUID()}`), customer)
      .send({ ...notice(), version: 0 })
      .expect(403);
    await withSession(http().patch(`/api/v1/announcements/${randomUUID()}/enabled`), customer)
      .send({ enabled: false, version: 0 })
      .expect(403);
    await http().post('/api/v1/announcements').set('Cookie', staff.cookies).send(notice()).expect(403);
    await post('', staff, notice({ title: '  ' })).expect(422);
    await post(
      '',
      staff,
      notice({ startsAt: '2026-11-26T12:00:00+07:00', endsAt: '2026-11-26T11:59:00+07:00' }),
    ).expect(422);
    await post('', staff, notice({ startsAt: 'invalid' })).expect(422);
    await post('', staff, notice({ startsAt: '2026-11-26T12:00:00' })).expect(422);
    await post('', staff, notice({ endsAt: '2026-11-26' })).expect(422);
    await post('', staff, notice({ content: 'a'.repeat(4001) })).expect(422);
    await get('/active', staff).expect(403);
  });

  it('uses server time, inclusive start and exclusive end; disabled announcements never show', async () => {
    const start = new Date('2026-11-26T05:00:00Z');
    const end = new Date('2026-11-26T06:00:00Z');
    const scheduled = await post(
      '',
      staff,
      notice({ startsAt: start.toISOString(), endsAt: end.toISOString() }),
    ).expect(201);
    const disabled = await post('', staff, notice({ enabled: false })).expect(201);
    const clock = jest.spyOn(app.get(Clock), 'now');
    const ids = async () =>
      (await get('/active', customer).expect(200)).body.map((n: { id: string }) => n.id);
    clock.mockReturnValue(new Date(start.getTime() - 1));
    expect(await ids()).not.toContain(scheduled.body.id);
    clock.mockReturnValue(start);
    expect(await ids()).toContain(scheduled.body.id);
    expect(await ids()).not.toContain(disabled.body.id);
    clock.mockReturnValue(end);
    expect(await ids()).not.toContain(scheduled.body.id);
  });

  it('persists closing per customer and revision, supports retry, and republishes updated content', async () => {
    const item = (await post('', staff, notice()).expect(201)).body;
    await post(`/${item.id}/dismiss`, customer, { version: item.version }).expect(200);
    await post(`/${item.id}/dismiss`, customer, { version: item.version }).expect(200);
    expect((await get('/active', customer)).body.some((n: { id: string }) => n.id === item.id)).toBe(false);
    expect((await get('/active', other)).body.some((n: { id: string }) => n.id === item.id)).toBe(true);
    const user = await db.user.findUniqueOrThrow({ where: { username: 'customer01' } });
    expect(
      await db.announcementDismissal.count({ where: { announcementId: item.id, userId: user.id } }),
    ).toBe(1);
    const changed = await withSession(http().put(`/api/v1/announcements/${item.id}`), staff)
      .send({ ...notice({ content: 'Ưu đãi mới 30%' }), version: item.version })
      .expect(200);
    expect(changed.body.version).toBe(1);
    expect((await get('/active', customer)).body.find((n: { id: string }) => n.id === item.id).content).toBe(
      'Ưu đãi mới 30%',
    );
    await post(`/${item.id}/dismiss`, customer, { version: 0 }).expect(409);
    await post(`/${item.id}/dismiss`, customer, { version: 1, userId: randomUUID() }).expect(422);
    expect(await db.auditLog.count({ where: { action: 'ANNOUNCEMENT_CHANGED', entityId: item.id } })).toBe(2);
  });

  it('toggle takes effect immediately, preserves schedule and rejects stale edits', async () => {
    const item = (await post('', staff, notice()).expect(201)).body;
    await withSession(http().patch(`/api/v1/announcements/${item.id}/enabled`), staff)
      .send({ enabled: false, version: 0 })
      .expect(200);
    expect((await get('/active', customer)).body.some((n: { id: string }) => n.id === item.id)).toBe(false);
    await withSession(http().put(`/api/v1/announcements/${item.id}`), staff)
      .send({ ...notice(), version: 0 })
      .expect(409);
    await withSession(http().patch(`/api/v1/announcements/${item.id}/enabled`), staff)
      .send({ enabled: true, version: 1 })
      .expect(200);
    expect((await get('/active', customer)).body.some((n: { id: string }) => n.id === item.id)).toBe(true);
    await post(`/${randomUUID()}/dismiss`, customer, { version: 0 }).expect(404);
  });
});
