import { INestApplication } from '@nestjs/common';
import { writeFileSync } from 'fs';
import { resolve } from 'path';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { FloorService } from '../src/modules/floor/floor.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { freeAllStations, freshCustomer } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';

interface FloorStation {
  code: string;
  maintenanceStatus: string;
  session: null | { id: string; status: string; customerName: string | null; priceSnapshotVnd: number; elapsedSeconds: number };
  seat: null | { code: string; occupancy: string; confidence: number | null; lastObservedAt: string | null; source: string | null };
}

describe('Floor plan & dashboard (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let staff: Session;
  let customer: Session;
  const http = () => request(app.getHttpServer());
  const floor = async (s: Session = staff) => (await http().get('/api/v1/floor-plan').set('Cookie', s.cookies).expect(200)).body;
  const findStation = (body: { zones: { stations: FloorStation[] }[] }, code: string) =>
    body.zones.flatMap((z) => z.stations).find((s) => s.code === code)!;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    customer = await loginAs(app, 'customer01', TEST_SEED.SEED_CUSTOMER_PASSWORD);
  });
  beforeEach(async () => freeAllStations(prisma));
  afterAll(async () => app.close());

  it('floor-plan có zone STD (≥20 máy) và VIP (4 máy); ghế chưa quan sát = UNKNOWN; máy rảnh session null', async () => {
    const body = await floor();
    const std = body.zones.find((z: { code: string }) => z.code === 'STD');
    const vip = body.zones.find((z: { code: string }) => z.code === 'VIP');
    expect(std.stations.length).toBeGreaterThanOrEqual(20);
    expect(vip.stations.map((s: FloorStation) => s.code)).toEqual(['PC-21', 'PC-22', 'PC-23', 'PC-24']);
    const pc01 = findStation(body, 'PC-01');
    expect(pc01.session).toBeNull();
    expect(pc01.seat).toEqual({ id: expect.any(String), code: 'S-01', occupancy: 'UNKNOWN', confidence: null, lastObservedAt: null, source: null, hint: null });
    expect(new Date(body.generatedAt).getTime()).toBeGreaterThan(Date.now() - 10_000);
  });

  it('sau khi mở PC-08: card có session ACTIVE, tên khách, giá snapshot, elapsedSeconds', async () => {
    const c = await freshCustomer(prisma, 'Khách floor');
    const st = await prisma.station.findUniqueOrThrow({ where: { code: 'PC-08' } });
    const res = await withSession(http().post('/api/v1/gaming-sessions'), staff).send({ stationId: st.id, customerId: c.id }).expect(201);
    await prisma.gamingSession.update({ where: { id: res.body.id }, data: { startedAt: new Date(Date.now() - 120_000) } });
    const pc08 = findStation(await floor(), 'PC-08');
    expect(pc08.session).toMatchObject({ id: res.body.id, status: 'ACTIVE', customerName: c.displayName, priceSnapshotVnd: 10_000 });
    expect(pc08.session!.elapsedSeconds).toBeGreaterThanOrEqual(119);
  });

  it('máy bảo trì hiển thị maintenanceStatus MAINTENANCE', async () => {
    await prisma.station.update({ where: { code: 'PC-14' }, data: { maintenanceStatus: 'MAINTENANCE' } });
    expect(findStation(await floor(), 'PC-14').maintenanceStatus).toBe('MAINTENANCE');
  });

  it('read model floor-plan dùng ≤ 3 truy vấn SQL (không N+1; không tính truy vấn xác thực của guard)', async () => {
    let n = 0;
    const off = prisma.onQuery(() => (n += 1));
    await app.get(FloorService).floorPlan();
    off();
    expect(n).toBeGreaterThan(0);
    expect(n).toBeLessThanOrEqual(3);
  });

  it('NFR-06: p95 < 300 ms trên 20 lần gọi (ghi số đo vào tmp/perf-floor-plan.json)', async () => {
    const times: number[] = [];
    for (let i = 0; i < 20; i++) {
      const t = performance.now();
      await floor();
      times.push(performance.now() - t);
    }
    const sorted = [...times].sort((a, b) => a - b);
    const p95 = sorted[Math.ceil(0.95 * sorted.length) - 1];
    writeFileSync(
      resolve(__dirname, '../../../tmp/perf-floor-plan.json'),
      JSON.stringify({ runs: 20, p50: sorted[9], p95, max: sorted[19], unit: 'ms', at: new Date().toISOString() }, null, 2),
    );
    expect(p95).toBeLessThan(300);
  });

  it('Customer gọi floor-plan → 403; dashboard → 403', async () => {
    await http().get('/api/v1/floor-plan').set('Cookie', customer.cookies).expect(403);
    await http().get('/api/v1/dashboard/summary').set('Cookie', customer.cookies).expect(403);
  });

  it('dashboard/summary: đếm máy/phiên/bảo trì và doanh thu hôm nay từ payments CONFIRMED', async () => {
    const openAlerts = await prisma.securityAlert.count({ where: { status: { in: ['OPEN', 'INVESTIGATING'] } } });
    const before = (await http().get('/api/v1/dashboard/summary').set('Cookie', staff.cookies).expect(200)).body;
    expect(before).toMatchObject({ sessionsActive: 0, sessionsPaused: 0, stationsMaintenance: 0, openAlerts, isDemoData: true });
    expect(before.stationsTotal).toBeGreaterThanOrEqual(24);

    const st = await prisma.station.findUniqueOrThrow({ where: { code: 'PC-03' } });
    const s = await withSession(http().post('/api/v1/gaming-sessions'), staff).send({ stationId: st.id, customerId: null }).expect(201);
    await prisma.gamingSession.update({ where: { id: s.body.id }, data: { startedAt: new Date(Date.now() - 3_600_000) } });
    await prisma.station.update({ where: { code: 'PC-04' }, data: { maintenanceStatus: 'MAINTENANCE' } });
    const mid = (await http().get('/api/v1/dashboard/summary').set('Cookie', staff.cookies).expect(200)).body;
    expect(mid).toMatchObject({ sessionsActive: 1, stationsMaintenance: 1 });

    const ended = await withSession(http().post(`/api/v1/gaming-sessions/${s.body.id}/end`), staff)
      .set('Idempotency-Key', `dash-${Date.now()}`)
      .send({ paymentMethod: 'CASH', cashReceivedConfirmed: true })
      .expect(200);
    const after = (await http().get('/api/v1/dashboard/summary').set('Cookie', staff.cookies).expect(200)).body;
    expect(after.sessionsActive).toBe(0);
    expect(after.revenueTodayVnd - before.revenueTodayVnd).toBe(ended.body.totalAmountVnd);
  });
});
