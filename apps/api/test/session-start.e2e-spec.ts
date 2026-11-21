import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { freeAllStations, freshCustomer } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';

describe('Start gaming session (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let staff1: Session;
  let staff2: Session;
  let customer: Session;
  const http = () => request(app.getHttpServer());
  const station = (code: string) => prisma.station.findUniqueOrThrow({ where: { code } });
  const start = (s: Session, body: object, key?: string) => {
    const r = withSession(http().post('/api/v1/gaming-sessions'), s);
    return (key ? r.set('Idempotency-Key', key) : r).send(body);
  };

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    staff1 = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    staff2 = await loginAs(app, 'staff2', TEST_SEED.SEED_STAFF_PASSWORD);
    customer = await loginAs(app, 'customer01', TEST_SEED.SEED_CUSTOMER_PASSWORD);
  });
  beforeEach(async () => freeAllStations(prisma));
  afterAll(async () => app.close());

  it('TC-01: mở PC-08 rảnh → 201 ACTIVE, priceSnapshotVnd 10000, có SESSION_STARTED + audit', async () => {
    const s = await station('PC-08');
    const c = await freshCustomer(prisma);
    const res = await start(staff1, { stationId: s.id, customerId: c.id }).expect(201);
    expect(res.body).toMatchObject({ status: 'ACTIVE', priceSnapshotVnd: 10_000, stationId: s.id, customerId: c.id });
    expect(Date.now() - new Date(res.body.startedAt).getTime()).toBeLessThan(10_000);
    expect(await prisma.systemEvent.count({ where: { eventType: 'SESSION_STARTED', entityId: res.body.id } })).toBe(1);
    expect(await prisma.auditLog.count({ where: { action: 'SESSION_STARTED', entityId: res.body.id } })).toBe(1);
  });

  it('khách vãng lai (customerId null) → 201; VIP dùng giá 15000', async () => {
    const s = await station('PC-21');
    const res = await start(staff1, { stationId: s.id, customerId: null }).expect(201);
    expect(res.body).toMatchObject({ customerId: null, priceSnapshotVnd: 15_000 });
  });

  it('TC-02: 2 staff mở PC-08 đồng thời → một 201, một 409 STATION_BUSY; DB có đúng 1 phiên mở', async () => {
    const s = await station('PC-08');
    const [a, b] = await Promise.all([start(staff1, { stationId: s.id, customerId: null }), start(staff2, { stationId: s.id, customerId: null })]);
    expect([a.status, b.status].sort()).toEqual([201, 409]);
    expect([a, b].find((r) => r.status === 409)!.body.error.code).toBe('STATION_BUSY');
    expect(await prisma.gamingSession.count({ where: { stationId: s.id, status: { in: ['ACTIVE', 'PAUSED'] } } })).toBe(1);
  });

  it('máy đã có phiên → 409 STATION_BUSY', async () => {
    const s = await station('PC-09');
    await start(staff1, { stationId: s.id, customerId: null }).expect(201);
    const res = await start(staff2, { stationId: s.id, customerId: null }).expect(409);
    expect(res.body.error.code).toBe('STATION_BUSY');
  });

  it('máy MAINTENANCE → 409 STATION_IN_MAINTENANCE', async () => {
    const s = await station('PC-14');
    await prisma.station.update({ where: { id: s.id }, data: { maintenanceStatus: 'MAINTENANCE' } });
    const res = await start(staff1, { stationId: s.id, customerId: null }).expect(409);
    expect(res.body.error.code).toBe('STATION_IN_MAINTENANCE');
  });

  it('zone không có giá hiệu lực → 422 PRICING_NOT_FOUND', async () => {
    const z = await prisma.zone.create({ data: { code: `NOP${Date.now() % 100000}`, name: 'Không giá' } });
    const s = await prisma.station.create({ data: { zoneId: z.id, code: `${z.code}-1`.slice(0, 16), name: 'x' } });
    const res = await start(staff1, { stationId: s.id, customerId: null }).expect(422);
    expect(res.body.error.code).toBe('PRICING_NOT_FOUND');
  });

  it('customerId không tồn tại → 404; stationId không tồn tại → 404; stationId sai định dạng → 422', async () => {
    const s = await station('PC-15');
    await start(staff1, { stationId: s.id, customerId: '00000000-0000-4000-8000-000000000000' }).expect(404);
    await start(staff1, { stationId: '00000000-0000-4000-8000-000000000000', customerId: null }).expect(404);
    await start(staff1, { stationId: 'PC-15', customerId: null }).expect(422);
  });

  it('Customer role gọi → 403', async () => {
    const s = await station('PC-16');
    await start(customer, { stationId: s.id, customerId: null }).expect(403);
  });

  it('có Idempotency-Key: gửi lại → replayed, không tạo phiên thứ hai', async () => {
    const s = await station('PC-17');
    const k = `start-${Date.now()}`;
    const a = await start(staff1, { stationId: s.id, customerId: null }, k).expect(201);
    const b = await start(staff1, { stationId: s.id, customerId: null }, k).expect(201);
    expect(b.headers['idempotent-replayed']).toBe('true');
    expect(b.body.id).toBe(a.body.id);
  });

  it('GET /gaming-sessions?status=ACTIVE&stationId và GET /gaming-sessions/:id', async () => {
    const s = await station('PC-18');
    const c = await freshCustomer(prisma, 'Khách list');
    const created = await start(staff1, { stationId: s.id, customerId: c.id }).expect(201);
    const list = await http().get(`/api/v1/gaming-sessions?status=ACTIVE&stationId=${s.id}`).set('Cookie', staff1.cookies).expect(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0]).toMatchObject({ id: created.body.id, station: { code: 'PC-18' }, customerName: c.displayName });
    const one = await http().get(`/api/v1/gaming-sessions/${created.body.id}`).set('Cookie', staff1.cookies).expect(200);
    expect(one.body).toMatchObject({ id: created.body.id, status: 'ACTIVE', totalAmountVnd: null });
    await http().get('/api/v1/gaming-sessions?status=RUNNING').set('Cookie', staff1.cookies).expect(422);
  });

  it('Review F4: 2 request song song cùng Idempotency-Key → cả hai 201 cùng phiên (replay, không 409)', async () => {
    const s = await station('PC-19');
    const k = `start-par-${Date.now()}`;
    const [a, b] = await Promise.all([start(staff1, { stationId: s.id, customerId: null }, k), start(staff1, { stationId: s.id, customerId: null }, k)]);
    expect([a.status, b.status]).toEqual([201, 201]);
    expect(a.body.id).toBe(b.body.id);
  });
});
