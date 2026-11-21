import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { freeAllStations } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';

describe('Zones, stations, seats, maintenance (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Session;
  let staff: Session;
  const http = () => request(app.getHttpServer());
  const station = (code: string) => prisma.station.findUniqueOrThrow({ where: { code } });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
  });
  beforeEach(async () => freeAllStations(prisma));
  afterAll(async () => app.close());

  it('GET /zones và GET /stations (Staff) trả dữ liệu seed kèm zone + ghế', async () => {
    const zones = await http().get('/api/v1/zones').set('Cookie', staff.cookies).expect(200);
    expect(zones.body.map((z: { code: string }) => z.code)).toEqual(expect.arrayContaining(['STD', 'VIP']));
    const res = await http().get('/api/v1/stations').set('Cookie', staff.cookies).expect(200);
    const pc08 = res.body.find((s: { code: string }) => s.code === 'PC-08');
    expect(pc08).toMatchObject({ code: 'PC-08', maintenanceStatus: 'NORMAL', zone: { code: 'STD' }, seat: { code: 'S-08' } });
  });

  it('GET /stations?zoneId lọc theo zone; GET /stations/:id 404 khi không có', async () => {
    const vip = await prisma.zone.findUniqueOrThrow({ where: { code: 'VIP' } });
    const res = await http().get(`/api/v1/stations?zoneId=${vip.id}`).set('Cookie', staff.cookies).expect(200);
    expect(res.body.map((s: { code: string }) => s.code)).toEqual(['PC-21', 'PC-22', 'PC-23', 'PC-24']);
    await http().get('/api/v1/stations/00000000-0000-4000-8000-000000000000').set('Cookie', staff.cookies).expect(404);
  });

  it('Staff POST /stations → 403; Staff POST /zones → 403', async () => {
    const std = await prisma.zone.findUniqueOrThrow({ where: { code: 'STD' } });
    await withSession(http().post('/api/v1/stations'), staff).send({ zoneId: std.id, code: 'PC-90', name: 'Máy 90' }).expect(403);
    await withSession(http().post('/api/v1/zones'), staff).send({ code: 'ZZ', name: 'Z' }).expect(403);
  });

  it('Admin tạo máy → 201 + audit STATION_CHANGED; code trùng → 409; code chứa <script> → 422', async () => {
    const std = await prisma.zone.findUniqueOrThrow({ where: { code: 'STD' } });
    const res = await withSession(http().post('/api/v1/stations'), admin).send({ zoneId: std.id, code: 'pc-90', name: 'Máy 90' }).expect(201);
    expect(res.body).toMatchObject({ code: 'PC-90', maintenanceStatus: 'NORMAL', seat: null });
    expect(await prisma.auditLog.count({ where: { action: 'STATION_CHANGED', entityId: res.body.id } })).toBe(1);
    const dup = await withSession(http().post('/api/v1/stations'), admin).send({ zoneId: std.id, code: 'PC-90', name: 'x' }).expect(409);
    expect(dup.body.error.code).toBe('CONFLICT');
    await withSession(http().post('/api/v1/stations'), admin).send({ zoneId: std.id, code: '<script>', name: 'x' }).expect(422);
    await withSession(http().post('/api/v1/stations'), admin)
      .send({ zoneId: '00000000-0000-4000-8000-000000000000', code: 'PC-91', name: 'x' })
      .expect(404);
  });

  it('Admin tạo zone + đổi tên → audit ZONE_CHANGED', async () => {
    const z = await withSession(http().post('/api/v1/zones'), admin).send({ code: 'EVT', name: 'Khu sự kiện' }).expect(201);
    const p = await withSession(http().patch(`/api/v1/zones/${z.body.id}`), admin).send({ name: 'Khu thi đấu' }).expect(200);
    expect(p.body.name).toBe('Khu thi đấu');
    expect(await prisma.auditLog.count({ where: { action: 'ZONE_CHANGED', entityId: z.body.id } })).toBe(2);
    await withSession(http().post('/api/v1/zones'), admin).send({ code: 'EVT', name: 'dup' }).expect(409);
  });

  it('Admin PATCH /stations/:id đổi tên/vị trí', async () => {
    const s = await station('PC-19');
    const res = await withSession(http().patch(`/api/v1/stations/${s.id}`), admin).send({ name: 'Máy 19 (góc)', position: 99 }).expect(200);
    expect(res.body).toMatchObject({ name: 'Máy 19 (góc)', position: 99 });
  });

  it('Staff bật/tắt bảo trì → 200 + audit/event STATION_MAINTENANCE_CHANGED', async () => {
    const s = await station('PC-10');
    const on = await withSession(http().post(`/api/v1/stations/${s.id}/maintenance`), staff)
      .send({ status: 'MAINTENANCE', reason: 'Hỏng chuột' })
      .expect(200);
    expect(on.body).toMatchObject({ maintenanceStatus: 'MAINTENANCE', maintenanceReason: 'Hỏng chuột' });
    const off = await withSession(http().post(`/api/v1/stations/${s.id}/maintenance`), staff).send({ status: 'NORMAL' }).expect(200);
    expect(off.body).toMatchObject({ maintenanceStatus: 'NORMAL', maintenanceReason: null });
    const logs = await prisma.auditLog.findMany({ where: { action: 'STATION_MAINTENANCE_CHANGED', entityId: s.id }, orderBy: { id: 'asc' } });
    expect(logs).toHaveLength(2);
    expect(logs[0].beforeRedacted).toMatchObject({ maintenanceStatus: 'NORMAL' });
    expect(logs[0].afterRedacted).toMatchObject({ maintenanceStatus: 'MAINTENANCE' });
    await withSession(http().post(`/api/v1/stations/${s.id}/maintenance`), staff).send({ status: 'BROKEN' }).expect(422);
  });

  it('bật MAINTENANCE khi máy có phiên ACTIVE → 409 STATION_BUSY', async () => {
    const s = await station('PC-11');
    const rule = await prisma.pricingRule.findFirstOrThrow({ where: { zoneId: s.zoneId, endsAt: null } });
    await prisma.gamingSession.create({
      data: { stationId: s.id, status: 'ACTIVE', startedAt: new Date(), priceSnapshotVnd: rule.pricePerHourVnd, pricingRuleId: rule.id, openedBy: 'test' },
    });
    const res = await withSession(http().post(`/api/v1/stations/${s.id}/maintenance`), staff).send({ status: 'MAINTENANCE' }).expect(409);
    expect(res.body.error.code).toBe('STATION_BUSY');
    expect((await station('PC-11')).maintenanceStatus).toBe('NORMAL');
  });

  it('gán ghế đã thuộc máy khác → 409 SEAT_ASSIGNED; bỏ gán rồi gán lại → 200', async () => {
    const s12 = await station('PC-12');
    const s13 = await station('PC-13');
    const seat12 = await prisma.seat.findUniqueOrThrow({ where: { code: 'S-12' } });
    const res = await withSession(http().put(`/api/v1/stations/${s13.id}/seat`), admin).send({ seatId: seat12.id }).expect(409);
    expect(res.body.error.code).toBe('SEAT_ASSIGNED');

    await withSession(http().put(`/api/v1/stations/${s12.id}/seat`), admin).send({ seatId: null }).expect(200);
    const moved = await withSession(http().put(`/api/v1/stations/${s13.id}/seat`), admin).send({ seatId: seat12.id }).expect(200);
    expect(moved.body.seat).toMatchObject({ code: 'S-12' });
    expect((await prisma.seat.findUniqueOrThrow({ where: { code: 'S-13' } })).stationId).toBeNull();
    await withSession(http().put(`/api/v1/stations/${s13.id}/seat`), staff).send({ seatId: null }).expect(403);
  });
});
