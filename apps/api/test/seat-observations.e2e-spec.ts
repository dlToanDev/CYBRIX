import { INestApplication } from '@nestjs/common';
import { randomBytes } from 'crypto';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { SeatMonitorService } from '../src/modules/seat-monitor/seat-monitor.service';
import { Clock } from '../src/common/clock';
import { encryptSecret } from '../src/common/util/secret-box';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { TEST_SEED } from './helpers/seed';

describe('Seat observations (UC-D06, SEC-06, TC-12)', () => {
  let app: INestApplication, prisma: PrismaService, now: Date, seatId: string;
  const http = () => request(app.getHttpServer());
  const event = (id: string, overrides: object = {}) => ({
    schema_version: '1.0',
    event_id: id,
    camera_id: 'cam-ingest',
    seat_id: 'S-08',
    occupancy: 'OCCUPIED',
    confidence: 0.93,
    observed_at: now.toISOString(),
    source: 'SIMULATED',
    ...overrides,
  });
  const post = (body: unknown) =>
    http()
      .post('/api/v1/internal/seat-observations')
      .set('Authorization', `Bearer ${TEST_SEED.SEED_VISION_TOKEN}`)
      .send(body);
  beforeAll(async () => {
    process.env.CAMERA_SECRET_KEY = randomBytes(32).toString('base64');
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    now = new Date();
    jest.spyOn(app.get(Clock), 'now').mockImplementation(() => new Date(now));
    seatId = (await prisma.seat.findUniqueOrThrow({ where: { code: 'S-08' } })).id;
    await prisma.seatCurrentState.deleteMany({ where: { seatId } });
    await prisma.camera.create({
      data: {
        code: 'cam-ingest',
        name: 'Ingest',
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
  });
  afterAll(async () => {
    jest.restoreAllMocks();
    await app?.close();
  });
  it('SEC-06: no token → 401; wrong scope → 403; vision cannot modify gaming sessions', async () => {
    await http().post('/api/v1/internal/seat-observations').send(event('no-token')).expect(401);
    await http()
      .post('/api/v1/internal/seat-observations')
      .set('Authorization', `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`)
      .send(event('wrong-scope'))
      .expect(403);
    await http()
      .post('/api/v1/gaming-sessions')
      .set('Authorization', `Bearer ${TEST_SEED.SEED_VISION_TOKEN}`)
      .send({})
      .expect(403);
  });
  it('accepts an observation and records one occupancy event; HTTP floor model reflects it', async () => {
    const r = await post(event('obs-happy')).expect(202);
    expect(r.body.results).toEqual([{ eventId: 'obs-happy', status: 'accepted' }]);
    expect(await prisma.seatCurrentState.findUnique({ where: { seatId } })).toMatchObject({
      occupancy: 'OCCUPIED',
      source: 'SIMULATED',
    });
    expect(
      await prisma.systemEvent.count({ where: { entityId: seatId, eventType: 'SEAT_OCCUPANCY_CHANGED' } }),
    ).toBe(1);
  });
  it('TC-12: duplicate or concurrent replay stores one row and one change event', async () => {
    expect((await post(event('obs-happy')).expect(202)).body.results[0].status).toBe('duplicate');
    now = new Date(now.getTime() + 1000);
    const responses = await Promise.all([
      post(event('obs-race')).expect(202),
      post(event('obs-race')).expect(202),
    ]);
    expect(responses.map((r) => r.body.results[0].status).sort()).toEqual(['accepted', 'duplicate']);
    expect(await prisma.seatObservation.count({ where: { eventId: 'obs-race' } })).toBe(1);
    expect(
      await prisma.systemEvent.count({ where: { entityId: seatId, eventType: 'SEAT_OCCUPANCY_CHANGED' } }),
    ).toBe(1);
  });
  it('rejects no timezone, future/old observations, wrong camera, invalid confidence', async () => {
    for (const [i, overrides] of [
      { observed_at: '2026-11-23T10:00:00' },
      { observed_at: new Date(now.getTime() + 300000).toISOString() },
      { observed_at: new Date(now.getTime() - 86401000).toISOString() },
      { camera_id: 'cam-unknown' },
      { confidence: 1.5 },
    ].entries()) {
      expect((await post(event(`obs-bad-${i}`, overrides)).expect(202)).body.results[0].status).toBe(
        'rejected',
      );
    }
    await post({ observations: [] }).expect(422);
    await post({ observations: Array.from({ length: 101 }, (_, i) => event(`obs-big-${i}`)) }).expect(422);
  });
  it('stores late observation as stale without replacing current; equal timestamps cannot flip state', async () => {
    const before = await prisma.seatCurrentState.findUniqueOrThrow({ where: { seatId } });
    expect(
      (
        await post(
          event('obs-late', { occupancy: 'EMPTY', observed_at: new Date(now.getTime() - 500).toISOString() }),
        ).expect(202)
      ).body.results[0].status,
    ).toBe('stale');
    expect((await post(event('obs-equal', { occupancy: 'EMPTY' })).expect(202)).body.results[0].status).toBe(
      'stale',
    );
    expect(await prisma.seatObservation.findUnique({ where: { eventId: 'obs-late' } })).toMatchObject({
      isStale: true,
    });
    expect(await prisma.seatCurrentState.findUnique({ where: { seatId } })).toEqual(before);
  });
  it('heartbeats keep occupied_since unchanged and refresh camera; disable makes seat UNKNOWN', async () => {
    const before = await prisma.seatCurrentState.findUniqueOrThrow({ where: { seatId } });
    now = new Date(now.getTime() + 10000);
    await post(event('obs-heartbeat')).expect(202);
    const after = await prisma.seatCurrentState.findUniqueOrThrow({ where: { seatId } });
    expect(after.occupiedSince).toEqual(before.occupiedSince);
    expect(after.stateSince).toEqual(before.stateSince);
    expect(after.lastObservedAt).toEqual(now);
    expect(await prisma.camera.findUnique({ where: { code: 'cam-ingest' } })).toMatchObject({
      health: 'OK',
      lastSeenAt: now,
    });
    await prisma.camera.update({ where: { code: 'cam-ingest' }, data: { status: 'DISABLED' } });
    expect((await post(event('obs-disabled')).expect(202)).body.results[0].reason).toBe(
      'SEAT_CAMERA_MISMATCH',
    );
  });
  it('review F2: unique stale heartbeats keep camera alive after clock correction', async () => {
    await prisma.camera.update({ where: { code: 'cam-ingest' }, data: { status: 'ACTIVE', health: 'OK' } });
    now = new Date(now.getTime() + 20000);
    const initial = new Date(now);
    await post(
      event('obs-clock-ahead', { observed_at: new Date(initial.getTime() + 50000).toISOString() }),
    ).expect(202);
    const state = await prisma.seatCurrentState.findUniqueOrThrow({ where: { seatId } });
    for (const seconds of [10, 20, 30]) {
      now = new Date(initial.getTime() + seconds * 1000);
      expect(
        (await post(event(`obs-clock-corrected-${seconds}`, { occupancy: 'EMPTY' })).expect(202)).body
          .results[0].status,
      ).toBe('stale');
    }
    await app.get(SeatMonitorService).tick(new Date(initial.getTime() + 31000));
    expect(await prisma.camera.findUnique({ where: { code: 'cam-ingest' } })).toMatchObject({
      health: 'OK',
      lastSeenAt: now,
    });
    expect(await prisma.seatCurrentState.findUnique({ where: { seatId } })).toEqual(state);
  });

  it('review F2: overlapping lagging camera has independent receipt liveness', async () => {
    const camera = await prisma.camera.create({
      data: {
        code: 'cam-ingest-lag',
        name: 'Lagging camera',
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
    const state = await prisma.seatCurrentState.findUniqueOrThrow({ where: { seatId } });
    const send = (id: string) =>
      post(event(id, { camera_id: camera.code, observed_at: new Date(now.getTime() - 1000).toISOString() }));
    expect((await send('obs-overlap-lag-1').expect(202)).body.results[0].status).toBe('stale');
    now = new Date(now.getTime() + 10000);
    expect((await send('obs-overlap-lag-2').expect(202)).body.results[0].status).toBe('stale');
    await app.get(SeatMonitorService).tick(new Date(now.getTime() + 1000));
    expect(await prisma.camera.findUnique({ where: { id: camera.id } })).toMatchObject({
      health: 'OK',
      lastSeenAt: now,
    });
    expect(await prisma.seatCurrentState.findUnique({ where: { seatId } })).toEqual(state);
  });
});
