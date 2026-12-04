import { INestApplication } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session } from './helpers/auth';
import { TEST_SEED } from './helpers/seed';

/**
 * Dữ liệu kiểm thử nằm ở năm 2025 để không lẫn với log phát sinh khi chạy test (đăng nhập, seed…).
 * Ngày D = 2025-06-10 (giờ VN) ⇔ [2025-06-09T17:00:00.000Z, 2025-06-10T17:00:00.000Z).
 */
const D = '2025-06-10';

describe('Analytics Overview API (Task 5.5 / UC-E03)', () => {
  let app: INestApplication, prisma: PrismaService, admin: Session, staff: Session;
  let vipSeatId: string, stdSeatId: string, vipStationId: string;
  const http = () => request(app.getHttpServer());

  const overview = async (params: Record<string, string> = {}, status = 200) => {
    const qs = new URLSearchParams(params).toString();
    const res = await http()
      .get(`/api/v1/analytics/overview${qs ? `?${qs}` : ''}`)
      .set('Cookie', admin.cookies)
      .expect(status);
    return res.body;
  };
  const day = (extra: Record<string, string> = {}) => overview({ from: D, to: D, ...extra });
  const hourlyTotal = (b: { eventsByHour: Record<string, number>[] }) =>
    b.eventsByHour.reduce((s, h) => s + h.INFO + h.LOW + h.MEDIUM + h.HIGH + h.CRITICAL, 0);
  const histogram = (b: { loginFailureHistogram: { count: number }[] }) =>
    b.loginFailureHistogram.map((h) => h.count);

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);

    const vipSeat = await prisma.seat.findUniqueOrThrow({ where: { code: 'S-21' } });
    const stdSeat = await prisma.seat.findUniqueOrThrow({ where: { code: 'S-01' } });
    const vipStation = await prisma.station.findUniqueOrThrow({ where: { code: 'PC-21' } });
    [vipSeatId, stdSeatId, vipStationId] = [vipSeat.id, stdSeat.id, vipStation.id];

    const ev = (
      id: string,
      eventType: string,
      severity: Prisma.SystemEventCreateManyInput['severity'],
      source: Prisma.SystemEventCreateManyInput['source'],
      occurredAt: string,
      extra: Partial<Prisma.SystemEventCreateManyInput> = {},
    ): Prisma.SystemEventCreateManyInput => ({
      eventId: `an_${id}`,
      eventType,
      severity,
      source,
      actorType: extra.actorId ? 'USER' : 'SYSTEM',
      occurredAt: new Date(occurredAt),
      metadata: {},
      ...extra,
    });
    const alice = { actorId: 'alice_secret', metadata: { username: 'alice_secret' } };
    const bob = { actorId: 'bob_secret', metadata: { username: 'bob_secret' } };

    await prisma.systemEvent.createMany({
      data: [
        // Trong ngày D
        ev('f1', 'AUTH_LOGIN_FAILED', 'LOW', 'API', '2025-06-09T17:00:00.000Z', alice), // 00:00 VN — biên dưới
        ev('f2', 'AUTH_LOGIN_FAILED', 'LOW', 'SIMULATED', '2025-06-10T16:59:59.999Z', alice), // 23:59:59.999 VN
        ev('f3', 'AUTH_LOGIN_FAILED', 'LOW', 'API', '2025-06-10T03:00:00.000Z', bob), // 10h VN
        ev('d1', 'ACCESS_DENIED', 'MEDIUM', 'API', '2025-06-10T04:00:00.000Z', { actorId: 'alice_secret' }), // 11h
        ev('s1', 'AUTH_LOGIN_SUCCESS', 'INFO', 'API', '2025-06-10T05:00:00.000Z', bob), // 12h
        ev('m1', 'SEAT_OCCUPIED_NO_SESSION', 'MEDIUM', 'VISION', '2025-06-10T06:00:00.000Z', {
          entityType: 'seat',
          entityId: vipSeat.id,
        }), // 13h, VIP
        ev('m2', 'SEAT_OCCUPIED_NO_SESSION', 'MEDIUM', 'SIMULATED', '2025-06-10T07:00:00.000Z', {
          entityType: 'seat',
          entityId: stdSeat.id,
        }), // 14h, STD
        ev('st1', 'STATION_CHANGED', 'HIGH', 'API', '2025-06-10T08:00:00.000Z', {
          actorId: 'admin_x',
          entityType: 'station',
          entityId: vipStation.id,
          metadata: { zoneCode: 'STD' }, // metadata không phải nguồn xác định zone
        }), // 15h, VIP
        // Ngoài ngày D (sát hai biên)
        ev('prev', 'AUTH_LOGIN_FAILED', 'LOW', 'API', '2025-06-09T16:59:59.999Z', alice), // 2025-06-09 23:59 VN
        ev('next', 'AUTH_LOGIN_FAILED', 'LOW', 'API', '2025-06-10T17:00:00.000Z', alice), // 2025-06-11 00:00 VN
        // Chuyển tháng/năm
        ev('ye1', 'AUTH_LOGIN_FAILED', 'LOW', 'API', '2025-12-31T16:59:59.999Z', bob), // 2025-12-31 23:59 VN
        ev('ye2', 'AUTH_LOGIN_FAILED', 'LOW', 'API', '2025-12-31T17:00:00.000Z', bob), // 2026-01-01 00:00 VN
        // Ngày chỉ có log API (2025-07-15 VN)
        ev('ao1', 'AUTH_LOGIN_FAILED', 'LOW', 'API', '2025-07-15T02:00:00.000Z', alice),
        ev('ao2', 'ACCESS_DENIED', 'MEDIUM', 'API', '2025-07-15T03:00:00.000Z', alice),
        ev('ao3', 'SEAT_OCCUPIED_NO_SESSION', 'MEDIUM', 'API', '2025-07-15T04:00:00.000Z', {
          entityType: 'seat',
          entityId: vipSeat.id,
        }),
      ],
    });

    await prisma.securityAlert.create({
      data: {
        alertKey: 'an_test_resolved',
        category: 'SECURITY',
        type: 'TEST',
        severity: 'LOW',
        status: 'RESOLVED',
        entityType: 'user',
        entityId: 'x',
        summary: 'test',
        evidence: {},
        createdAt: new Date('2025-06-10T02:00:00.000Z'),
        resolvedAt: new Date('2025-06-10T02:30:00.000Z'),
      },
    });

    const rule = await prisma.pricingRule.findFirstOrThrow({ where: { zoneId: vipStation.zoneId } });
    await prisma.gamingSession.create({
      data: {
        stationId: vipStation.id,
        status: 'ACTIVE',
        startedAt: new Date(),
        priceSnapshotVnd: 15000,
        pricingRuleId: rule.id,
        openedBy: 'test',
      },
    });
  });

  afterAll(async () => {
    await app?.close();
  });

  it('restricts overview to analytics.read permission (Staff 403, Admin 200)', async () => {
    await http().get('/api/v1/analytics/overview').expect(401);
    await http().get('/api/v1/analytics/overview').set('Cookie', staff.cookies).expect(403);
    const body = await overview();
    for (const k of ['activeSessions', 'loginFailures', 'openAlerts', 'deniedRatio', 'seatMismatches'])
      expect(body.kpis).toHaveProperty(k);
    for (const k of [
      'eventsByHour',
      'loginFailureHistogram',
      'topAccounts',
      'alertResolution',
      'isSimulatedIncluded',
      'range',
      'scope',
    ])
      expect(body).toHaveProperty(k);
    expect(body.scope.currentState).toEqual(['kpis.activeSessions', 'kpis.openAlerts']);
  });

  describe('khoảng ngày theo giờ Việt Nam', () => {
    it('cùng một ngày → [D-1 17:00Z, D 17:00Z), gồm đúng hai biên và log cuối ngày', async () => {
      const b = await day();
      expect(b.range).toEqual({ from: '2025-06-09T17:00:00.000Z', to: '2025-06-10T17:00:00.000Z' });
      expect(b.kpis.loginFailures).toBe(3); // f1 (biên dưới), f2 (23:59:59.999), f3; không có prev/next
      expect(b.eventsByHour.find((h: { hour: number }) => h.hour === 0).LOW).toBe(1);
      expect(b.eventsByHour.find((h: { hour: number }) => h.hour === 23).LOW).toBe(1);
    });

    it('log 00:00 VN ngày kế tiếp thuộc ngày kế tiếp', async () => {
      const b = await overview({ from: '2025-06-11', to: '2025-06-11' });
      expect(b.kpis.loginFailures).toBe(1);
    });

    it('nhiều ngày', async () => {
      const b = await overview({ from: '2025-06-09', to: '2025-06-11' });
      expect(b.range).toEqual({ from: '2025-06-08T17:00:00.000Z', to: '2025-06-11T17:00:00.000Z' });
      expect(b.kpis.loginFailures).toBe(5);
    });

    it('chuyển tháng/năm', async () => {
      expect((await overview({ from: '2025-12-31', to: '2025-12-31' })).kpis.loginFailures).toBe(1);
      expect((await overview({ from: '2026-01-01', to: '2026-01-01' })).kpis.loginFailures).toBe(1);
      expect((await overview({ from: '2025-12-31', to: '2026-01-01' })).kpis.loginFailures).toBe(2);
    });

    it('date-time có offset vẫn được chấp nhận với cận trên loại trừ', async () => {
      const b = await overview({ from: '2025-06-10T00:00:00+07:00', to: '2025-06-11T00:00:00+07:00' });
      expect(b.kpis.loginFailures).toBe(3);
    });

    it('giới hạn 31 ngày: 31 ngày lịch → 200, 32 ngày → 422', async () => {
      await overview({ from: '2025-06-01', to: '2025-07-01' }, 200);
      const res = await overview({ from: '2025-06-01', to: '2025-07-02' }, 422);
      expect(res.error.message).toMatch(/31 ngày/);
      const legacy = await overview(
        { from: new Date(Date.now() - 40 * 86400000).toISOString(), to: new Date().toISOString() },
        422,
      );
      expect(legacy.error.message).toMatch(/31 ngày/);
    });

    it('từ ngày > đến ngày, ngày không hợp lệ, sai định dạng → 422', async () => {
      await overview({ from: '2025-06-11', to: '2025-06-10' }, 422);
      await overview({ from: '2025-02-30', to: '2025-03-01' }, 422);
      await overview({ from: '10/06/2025' }, 422);
      await overview({ from: '2025-06-10T00:00:00' }, 422); // thiếu offset
    });

    it('chỉ nhập một đầu', async () => {
      // chỉ "đến ngày": 7 ngày lịch 06-04..06-10 (gồm cả log prev của ngày 06-09)
      const onlyTo = await overview({ to: D });
      expect(onlyTo.range).toEqual({ from: '2025-06-03T17:00:00.000Z', to: '2025-06-10T17:00:00.000Z' });
      expect(onlyTo.kpis.loginFailures).toBe(4);
      // chỉ "từ ngày": đến hiện tại → vượt 31 ngày
      await overview({ from: D }, 422);
    });
  });

  describe('bộ lọc đồng bộ cho KPI log, biểu đồ, histogram, top tài khoản và nhãn mô phỏng', () => {
    it('returns database-backed daily, severity, source, event-type charts and a VN-hour heatmap', async () => {
      const b = await day();
      expect(b.totalEvents).toBe(8);
      expect(b.eventsByDay).toEqual([{ day: D, count: 8 }]);
      expect(b.eventsBySource).toEqual([
        { name: 'API', count: 5 },
        { name: 'SIMULATED', count: 2 },
        { name: 'VISION', count: 1 },
      ]);
      expect(b.eventsBySeverity).toEqual([
        { name: 'INFO', count: 1 },
        { name: 'LOW', count: 3 },
        { name: 'MEDIUM', count: 3 },
        { name: 'HIGH', count: 1 },
        { name: 'CRITICAL', count: 0 },
      ]);
      expect(b.eventsByType.find((r: { name: string }) => r.name === 'AUTH_LOGIN_FAILED').count).toBe(3);
      expect(b.activityHeatmap[0].hours).toHaveLength(24);
      expect(b.activityHeatmap[0].hours[0]).toBe(1);
      expect(b.activityHeatmap[0].hours[23]).toBe(1);
      const multi = await overview({ from: '2025-06-09', to: '2025-06-12' });
      expect(multi.eventsByDay).toEqual([
        { day: '2025-06-09', count: 1 },
        { day: D, count: 8 },
        { day: '2025-06-11', count: 1 },
        { day: '2025-06-12', count: 0 },
      ]);
    });

    it('keeps every new chart total equal to the hourly total for intersecting filters', async () => {
      const cases: Record<string, string>[] = [
        {},
        { source: 'API' },
        { source: 'SIMULATED' },
        { severity: 'LOW' },
        { eventType: 'AUTH_LOGIN_FAILED' },
        { source: 'SIMULATED', eventType: 'AUTH_LOGIN_FAILED' },
        { zone: 'VIP' },
        { zone: 'STD' },
        { zone: 'VIP', source: 'SIMULATED' },
      ];
      for (const filter of cases) {
        const b = await day(filter);
        const sum = (rows: { count: number }[]) => rows.reduce((total, row) => total + row.count, 0);
        expect(b.totalEvents).toBe(hourlyTotal(b));
        for (const field of ['eventsByDay', 'eventsByType', 'eventsBySource', 'eventsBySeverity'])
          expect(sum(b[field])).toBe(b.totalEvents);
        expect(
          b.activityHeatmap
            .flatMap((row: { hours: number[] }) => row.hours)
            .reduce((sum: number, count: number) => sum + count, 0),
        ).toBe(b.totalEvents);
      }
      const empty = await day({ eventType: 'UNKNOWN_TYPE' });
      expect(empty.eventsByDay).toEqual([{ day: D, count: 0 }]);
      expect(empty.eventsByType).toEqual([]);
      expect(empty.eventsBySource).toEqual([]);
      expect(empty.activityHeatmap[0].hours).toEqual(Array(24).fill(0));
    });

    it('không lọc', async () => {
      const b = await day();
      expect(b.kpis).toMatchObject({ loginFailures: 3, deniedRatio: 0.2, seatMismatches: 2 });
      expect(hourlyTotal(b)).toBe(8);
      expect(histogram(b)).toEqual([2, 0, 0]);
      expect(b.topAccounts).toEqual([
        { masked: 'a***t', count: 3 },
        { masked: 'b***t', count: 2 },
        { masked: 'a***x', count: 1 },
      ]);
      expect(b.isSimulatedIncluded).toBe(true);
      expect(b.alertResolution).toEqual({ medianMinutes: 30, p90Minutes: 30 });
    });

    it('severity', async () => {
      const b = await day({ severity: 'LOW' });
      expect(b.kpis).toMatchObject({ loginFailures: 3, deniedRatio: 0, seatMismatches: 0 });
      expect(hourlyTotal(b)).toBe(3);
      expect(
        b.eventsByHour.every((h: Record<string, number>) => h.INFO + h.MEDIUM + h.HIGH + h.CRITICAL === 0),
      ).toBe(true);
      expect(b.topAccounts).toEqual([
        { masked: 'a***t', count: 2 },
        { masked: 'b***t', count: 1 },
      ]);
      expect(b.isSimulatedIncluded).toBe(true);
    });

    it('source', async () => {
      const api = await day({ source: 'API' });
      expect(api.kpis).toMatchObject({ loginFailures: 2, deniedRatio: 0.25, seatMismatches: 0 });
      expect(hourlyTotal(api)).toBe(5);
      expect(histogram(api)).toEqual([2, 0, 0]);
      expect(api.isSimulatedIncluded).toBe(false);

      const sim = await day({ source: 'SIMULATED' });
      expect(sim.kpis).toMatchObject({ loginFailures: 1, seatMismatches: 1 });
      expect(hourlyTotal(sim)).toBe(2);
      expect(sim.topAccounts).toEqual([{ masked: 'a***t', count: 1 }]);
      expect(sim.isSimulatedIncluded).toBe(true);
    });

    it('zone suy ra qua seat/station, không theo metadata.zoneCode', async () => {
      const vip = await day({ zone: 'VIP' });
      expect(vip.kpis).toMatchObject({ loginFailures: 0, seatMismatches: 1, deniedRatio: 0 });
      expect(hourlyTotal(vip)).toBe(2);
      expect(vip.eventsByHour.find((h: { hour: number }) => h.hour === 13).MEDIUM).toBe(1);
      expect(vip.eventsByHour.find((h: { hour: number }) => h.hour === 15).HIGH).toBe(1);
      expect(histogram(vip)).toEqual([0, 0, 0]);
      expect(vip.topAccounts).toEqual([{ masked: 'a***x', count: 1 }]);
      expect(vip.isSimulatedIncluded).toBe(false);

      const std = await day({ zone: 'STD' });
      expect(std.kpis.seatMismatches).toBe(1);
      expect(hourlyTotal(std)).toBe(1); // st1 có metadata.zoneCode=STD nhưng thuộc máy VIP
      expect(std.isSimulatedIncluded).toBe(true);
    });

    it('eventType giao với loại sự kiện của từng thống kê', async () => {
      const denied = await day({ eventType: 'ACCESS_DENIED' });
      expect(denied.kpis).toMatchObject({ loginFailures: 0, deniedRatio: 1, seatMismatches: 0 });
      expect(hourlyTotal(denied)).toBe(1);
      expect(histogram(denied)).toEqual([0, 0, 0]);
      expect(denied.topAccounts).toEqual([{ masked: 'a***t', count: 1 }]);
      expect(denied.isSimulatedIncluded).toBe(false);

      const failed = await day({ eventType: 'AUTH_LOGIN_FAILED' });
      expect(failed.kpis).toMatchObject({ loginFailures: 3, deniedRatio: 0, seatMismatches: 0 });
      expect(hourlyTotal(failed)).toBe(3);
      expect(histogram(failed)).toEqual([2, 0, 0]);
    });

    it('tổ hợp bộ lọc', async () => {
      const a = await day({ source: 'SIMULATED', eventType: 'AUTH_LOGIN_FAILED', severity: 'LOW' });
      expect(a.kpis).toMatchObject({ loginFailures: 1, seatMismatches: 0 });
      expect(hourlyTotal(a)).toBe(1);
      expect(a.eventsByHour.find((h: { hour: number }) => h.hour === 23).LOW).toBe(1);
      expect(histogram(a)).toEqual([1, 0, 0]);
      expect(a.topAccounts).toEqual([{ masked: 'a***t', count: 1 }]);
      expect(a.isSimulatedIncluded).toBe(true);

      const b = await day({ zone: 'VIP', severity: 'MEDIUM', source: 'VISION' });
      expect(b.kpis.seatMismatches).toBe(1);
      expect(hourlyTotal(b)).toBe(1);
      expect(b.topAccounts).toEqual([]);
      expect(b.isSimulatedIncluded).toBe(false);
    });

    it('khoảng chỉ có log API + chọn SIMULATED → mọi thống kê log bằng 0/rỗng, không báo mô phỏng', async () => {
      const apiOnly = await overview({ from: '2025-07-15', to: '2025-07-15' });
      expect(apiOnly.kpis).toMatchObject({ loginFailures: 1, seatMismatches: 1, deniedRatio: 0.5 });
      expect(apiOnly.isSimulatedIncluded).toBe(false);
      const sim = await overview({ from: '2025-07-15', to: '2025-07-15', source: 'SIMULATED' });
      expect(sim.kpis).toMatchObject({ loginFailures: 0, deniedRatio: 0, seatMismatches: 0 });
      expect(hourlyTotal(sim)).toBe(0);
      expect(histogram(sim)).toEqual([0, 0, 0]);
      expect(sim.topAccounts).toEqual([]);
      expect(sim.isSimulatedIncluded).toBe(false);
    });

    it('eventType=AUTH_LOGIN_FAILED: tổng biểu đồ theo giờ = KPI đăng nhập thất bại với mọi bộ lọc đi kèm', async () => {
      const cases: Record<string, string>[] = [
        {},
        { source: 'API' },
        { source: 'SIMULATED' },
        { severity: 'LOW' },
        { severity: 'HIGH' },
        { zone: 'VIP' },
      ];
      for (const extra of cases) {
        const b = await day({ eventType: 'AUTH_LOGIN_FAILED', ...extra });
        expect(hourlyTotal(b)).toBe(b.kpis.loginFailures);
      }
      expect((await day({ eventType: 'AUTH_LOGIN_FAILED' })).kpis.loginFailures).toBe(3);
    });

    it('không có dữ liệu: zone không tồn tại, tổ hợp rỗng, ngày trống', async () => {
      const emptyCases: Record<string, string>[] = [
        { zone: 'NOPE' },
        { zone: 'VIP', source: 'SIMULATED' },
        { eventType: 'UNKNOWN_TYPE' },
      ];
      for (const params of emptyCases) {
        const b = await day(params);
        expect(b.kpis).toMatchObject({ loginFailures: 0, deniedRatio: 0, seatMismatches: 0 });
        expect(hourlyTotal(b)).toBe(0);
        expect(histogram(b)).toEqual([0, 0, 0]);
        expect(b.topAccounts).toEqual([]);
        expect(b.isSimulatedIncluded).toBe(false);
      }
      const empty = await overview({ from: '2025-06-20', to: '2025-06-20' });
      expect(hourlyTotal(empty)).toBe(0);
      expect(empty.alertResolution).toEqual({ medianMinutes: 0, p90Minutes: 0 });
      expect(empty.isSimulatedIncluded).toBe(false);
    });

    it('KPI trạng thái hiện tại: không đổi theo bộ lọc log; activeSessions chỉ theo zone', async () => {
      const total = await prisma.gamingSession.count({ where: { status: 'ACTIVE' } });
      const vipActive = await prisma.gamingSession.count({
        where: { status: 'ACTIVE', station: { zone: { code: 'VIP' } } },
      });
      const open = await prisma.securityAlert.count({ where: { status: 'OPEN' } });
      expect(vipActive).toBeGreaterThanOrEqual(1);
      const stateCases: Record<string, string>[] = [
        {},
        { severity: 'CRITICAL' },
        { eventType: 'UNKNOWN_TYPE' },
        { source: 'VISION' },
      ];
      for (const params of stateCases) {
        const b = await day(params);
        expect(b.kpis.activeSessions).toBe(total);
        expect(b.kpis.openAlerts).toBe(open);
      }
      const vip = await day({ zone: 'VIP' });
      expect(vip.kpis.activeSessions).toBe(vipActive);
      expect(vip.kpis.openAlerts).toBe(open);
      expect((await day({ zone: 'NOPE' })).kpis.activeSessions).toBe(0);
    });
  });

  it('masks top accounts so raw usernames are never returned', async () => {
    const b = await day();
    expect(JSON.stringify(b)).not.toContain('alice_secret');
    expect(JSON.stringify(b)).not.toContain('bob_secret');
    for (const acc of b.topAccounts) expect(acc.masked).toMatch(/\*+/);
    expect([vipSeatId, stdSeatId, vipStationId].every((id) => !JSON.stringify(b).includes(id))).toBe(true);
  });
});
