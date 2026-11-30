import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { FloorService } from '../src/modules/floor/floor.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { freshZone } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';

type FloorStation = {
  id: string;
  session: { id: string } | null;
  notifications: { unreadMessages: number; pendingOrders: number };
};
type Floor = { zones: { stations: FloorStation[] }[] };

describe('Floor notifications by machine (e2e)', () => {
  let app: INestApplication;
  let db: PrismaService;
  let staff: Session;
  let otherStaff: Session;
  let customer: Session;
  let staffId: string;
  let customerUserId: string;
  let customerId: string;
  const http = () => request(app.getHttpServer());
  const getFloor = async (actor = staff): Promise<Floor> =>
    (await http().get('/api/v1/floor-plan').set('Cookie', actor.cookies).expect(200)).body;
  const machine = (floor: Floor, id: string) =>
    floor.zones.flatMap((z) => z.stations).find((s) => s.id === id)!;

  async function playing(customerOverride = customerId) {
    const { station } = await freshZone(db);
    const res = await withSession(http().post('/api/v1/gaming-sessions'), staff)
      .send({ stationId: station.id, customerId: customerOverride })
      .expect(201);
    return { station, sessionId: res.body.id as string };
  }
  const message = (sessionId: string, senderId = customerUserId) =>
    db.chatMessage.create({
      data: {
        sessionId,
        senderId,
        senderKind: senderId === staffId ? 'STAFF' : 'CUSTOMER',
        senderName: 'Test',
        content: 'Hỗ trợ máy giúp em',
        clientMessageId: randomUUID(),
      },
    });
  const order = (p: Awaited<ReturnType<typeof playing>>) =>
    db.serviceOrder.create({
      data: {
        sessionId: p.sessionId,
        stationCode: p.station.code,
        customerName: 'Khách test',
        totalVnd: 20_000,
      },
    });

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(PrismaService);
    await runSeed(db, TEST_SEED);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    otherStaff = await loginAs(app, 'staff2', TEST_SEED.SEED_STAFF_PASSWORD);
    customer = await loginAs(app, 'customer01', TEST_SEED.SEED_CUSTOMER_PASSWORD);
    staffId = (await db.user.findUniqueOrThrow({ where: { username: 'staff1' } })).id;
    const c = await db.customer.findFirstOrThrow({ where: { user: { username: 'customer01' } } });
    customerId = c.id;
    customerUserId = c.userId!;
  });
  afterAll(async () => app?.close());

  it('counts unread messages by current session and individual staff reader, excluding their own messages', async () => {
    const p = await playing();
    const other = await playing();
    const first = await message(p.sessionId);
    await message(p.sessionId, staffId);
    await message(other.sessionId);
    expect(machine(await getFloor(), p.station.id).notifications.unreadMessages).toBe(1);
    expect(machine(await getFloor(otherStaff), p.station.id).notifications.unreadMessages).toBe(2);
    await withSession(http().post(`/api/v1/chat/sessions/${p.sessionId}/read`), staff)
      .send({ messageId: first.id })
      .expect(200);
    expect(machine(await getFloor(), p.station.id).notifications.unreadMessages).toBe(0);
    expect(machine(await getFloor(), other.station.id).notifications.unreadMessages).toBe(1);
    expect(machine(await getFloor(otherStaff), p.station.id).notifications.unreadMessages).toBe(2);
    await message(p.sessionId);
    expect(machine(await getFloor(), p.station.id).notifications.unreadMessages).toBe(1);
  });

  it('counts pending orders per machine, and removes them when accepted or cancelled', async () => {
    const p = await playing();
    const other = await playing();
    const a = await order(p);
    const b = await order(p);
    await order(other);
    expect(machine(await getFloor(), p.station.id).notifications.pendingOrders).toBe(2);
    await withSession(http().patch(`/api/v1/orders/${a.id}/status`), staff)
      .send({ status: 'CONFIRMED', version: 0 })
      .expect(200);
    expect(machine(await getFloor(), p.station.id).notifications.pendingOrders).toBe(1);
    await withSession(http().patch(`/api/v1/orders/${b.id}/status`), staff)
      .send({ status: 'CANCELLED', version: 0, reason: 'Khách đổi món' })
      .expect(200);
    expect(machine(await getFloor(), p.station.id).notifications.pendingOrders).toBe(0);
    expect(machine(await getFloor(), other.station.id).notifications.pendingOrders).toBe(1);
  });

  it('retains pending orders after a session ends but does not attach its chat to the next customer', async () => {
    const p = await playing();
    await message(p.sessionId);
    await order(p);
    await withSession(http().post(`/api/v1/gaming-sessions/${p.sessionId}/end`), staff)
      .set('Idempotency-Key', randomUUID())
      .send({ paymentMethod: 'DEFERRED' })
      .expect(200);
    const ended = machine(await getFloor(), p.station.id);
    expect(ended.session).toBeNull();
    expect(ended.notifications).toEqual({ unreadMessages: 0, pendingOrders: 1 });
    await withSession(http().post('/api/v1/gaming-sessions'), staff)
      .send({ stationId: p.station.id, customerId })
      .expect(201);
    expect(machine(await getFloor(), p.station.id).notifications).toEqual({
      unreadMessages: 0,
      pendingOrders: 1,
    });
  });

  it('filters orders by exact machine without bypassing customer ownership', async () => {
    const p = await playing();
    const otherCustomer = await db.customer.findFirstOrThrow({ where: { user: { username: 'customer02' } } });
    const other = await playing(otherCustomer.id);
    const mine = await order(p);
    await order(other);
    const list = await http()
      .get(`/api/v1/orders?stationId=${p.station.id}&status=PENDING`)
      .set('Cookie', staff.cookies)
      .expect(200);
    expect(list.body.items.map((o: { id: string }) => o.id)).toEqual([mine.id]);
    const foreign = await http()
      .get(`/api/v1/orders?stationId=${other.station.id}`)
      .set('Cookie', customer.cookies)
      .expect(200);
    expect(foreign.body).toMatchObject({ items: [], total: 0 });
    await http().get('/api/v1/orders?stationId=invalid').set('Cookie', staff.cookies).expect(422);
  });

  it('does not expose notification counts to a viewer without chat/order permissions or to customers', async () => {
    const p = await playing();
    await message(p.sessionId);
    await order(p);
    const floor = await app
      .get(FloorService)
      .floorPlan({
        kind: 'user',
        id: staffId,
        username: 'staff1',
        role: 'STAFF',
        permissions: new Set(['stations.read']),
        sessionId: randomUUID(),
        csrfTokenHash: '',
      });
    expect(machine(floor as Floor, p.station.id).notifications).toEqual({
      unreadMessages: 0,
      pendingOrders: 0,
    });
    await http().get('/api/v1/floor-plan').set('Cookie', customer.cookies).expect(403);
    await http().get('/api/v1/floor-plan').expect(401);
    await http()
      .get('/api/v1/floor-plan')
      .set('Authorization', `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`)
      .expect(403);
  });
});
