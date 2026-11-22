import { INestApplication } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { runSeed } from '../prisma/seed-lib';
import { encryptSecret } from '../src/common/util/secret-box';
import { SeatMonitorService } from '../src/modules/seat-monitor/seat-monitor.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { freeAllStations } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';
describe('Seat monitor TC-09, TC-10, TC-11', () => {
  let app: INestApplication,
    prisma: PrismaService,
    monitor: SeatMonitorService,
    cameraId: string,
    seatId: string;
  let now: Date;
  beforeAll(async () => {
    process.env.CAMERA_SECRET_KEY = randomBytes(32).toString('base64');
    app = await createTestApp();
    prisma = app.get(PrismaService);
    monitor = app.get(SeatMonitorService);
    await runSeed(prisma, TEST_SEED);
    seatId = (await prisma.seat.findUniqueOrThrow({ where: { code: 'S-09' } })).id;
    const camera = await prisma.camera.create({
      data: {
        code: 'cam-monitor',
        name: 'Monitor',
        sourceType: 'SIMULATED',
        sourceRefEncrypted: encryptSecret('SIMULATED'),
        regions: {
          create: {
            seatId,
            polygon: [
              [0, 0],
              [1, 0],
              [1, 1],
              [0, 1],
            ],
          },
        },
      },
    });
    cameraId = camera.id;
  });
  beforeEach(async () => {
    await freeAllStations(prisma);
    now = new Date(Date.now() + Math.random() * 1000000);
    await prisma.seatCurrentState.deleteMany();
    await prisma.camera.updateMany({ data: { status: 'DISABLED' } });
    await prisma.camera.update({
      where: { id: cameraId },
      data: { status: 'ACTIVE', health: 'OK', lastSeenAt: now },
    });
  });
  afterAll(async () => {
    await app?.close();
  });
  async function state(occupancy: 'EMPTY' | 'OCCUPIED' | 'UNKNOWN', seconds = 0) {
    const since = new Date(now.getTime() - seconds * 1000);
    await prisma.seatCurrentState.upsert({
      where: { seatId },
      create: {
        seatId,
        cameraId,
        occupancy,
        confidence: occupancy === 'UNKNOWN' ? 0 : 0.9,
        stateSince: since,
        occupiedSince: occupancy === 'OCCUPIED' ? since : null,
        lastObservedAt: now,
        source: 'SIMULATED',
      },
      update: {
        occupancy,
        stateSince: since,
        occupiedSince: occupancy === 'OCCUPIED' ? since : null,
        lastObservedAt: now,
      },
    });
  }
  async function activeSession() {
    const s = await prisma.station.findUniqueOrThrow({ where: { code: 'PC-09' } });
    const rule = await prisma.pricingRule.findFirstOrThrow({ where: { zoneId: s.zoneId, endsAt: null } });
    return prisma.gamingSession.create({
      data: {
        stationId: s.id,
        status: 'ACTIVE',
        startedAt: new Date(now.getTime() - 3600000),
        priceSnapshotVnd: rule.pricePerHourVnd,
        pricingRuleId: rule.id,
        openedBy: 'test',
      },
    });
  }
  it('TC-09: threshold 179/180, one alert per sitting, second sitting gets a new alert', async () => {
    await state('OCCUPIED', 179);
    expect((await monitor.tick(now)).mismatchesRaised).toBe(0);
    now = new Date(now.getTime() + 1000);
    await prisma.camera.update({ where: { id: cameraId }, data: { lastSeenAt: now } });
    expect((await monitor.tick(now)).mismatchesRaised).toBe(1);
    expect((await monitor.tick(now)).mismatchesRaised).toBe(0);
    const alerts = await prisma.securityAlert.findMany({
      where: { entityId: seatId, type: 'SEAT_OCCUPIED_NO_SESSION' },
    });
    expect(alerts).toHaveLength(1);
    await state('EMPTY');
    now = new Date(now.getTime() + 5000);
    await state('OCCUPIED', 180);
    expect((await monitor.tick(now)).mismatchesRaised).toBe(1);
  });
  it('OCCUPIED with ACTIVE or PAUSED session has no mismatch', async () => {
    const session = await activeSession();
    await state('OCCUPIED', 200);
    expect((await monitor.tick(now)).mismatchesRaised).toBe(0);
    await prisma.gamingSession.update({
      where: { id: session.id },
      data: { status: 'PAUSED', pausedAt: now },
    });
    expect((await monitor.tick(now)).mismatchesRaised).toBe(0);
  });
  it('TC-11: EMPTY + ACTIVE emits one hint event, keeps session and money unchanged', async () => {
    const session = await activeSession();
    await state('EMPTY', 181);
    expect((await monitor.tick(now)).emptyWithSession).toBe(1);
    expect((await monitor.tick(now)).emptyWithSession).toBe(0);
    expect(await prisma.gamingSession.findUnique({ where: { id: session.id } })).toEqual(session);
    expect(await prisma.payment.count({ where: { sessionId: session.id } })).toBe(0);
  });
  it('TC-10: camera silent for 31s makes UNKNOWN and emits one disconnect, before checking mismatches', async () => {
    await state('OCCUPIED', 500);
    await prisma.camera.update({
      where: { id: cameraId },
      data: { lastSeenAt: new Date(now.getTime() - 31000) },
    });
    expect(await monitor.tick(now)).toEqual({
      mismatchesRaised: 0,
      camerasMarkedStale: 1,
      emptyWithSession: 0,
    });
    expect(await prisma.seatCurrentState.findUnique({ where: { seatId } })).toMatchObject({
      occupancy: 'UNKNOWN',
      occupiedSince: null,
      source: 'SIMULATED',
    });
    expect((await monitor.tick(now)).camerasMarkedStale).toBe(0);
    expect(
      await prisma.systemEvent.count({ where: { entityId: cameraId, eventType: 'CAMERA_DISCONNECTED' } }),
    ).toBe(1);
  });
  it('UNKNOWN never produces EMPTY-with-session', async () => {
    await activeSession();
    await state('UNKNOWN', 200);
    expect((await monitor.tick(now)).emptyWithSession).toBe(0);
  });
  it('concurrent ticks deduplicate alerts and events', async () => {
    await state('OCCUPIED', 200);
    const results = await Promise.all([monitor.tick(now), monitor.tick(now)]);
    expect(results.reduce((s, r) => s + r.mismatchesRaised, 0)).toBe(1);
  });
});
