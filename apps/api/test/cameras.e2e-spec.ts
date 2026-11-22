import { INestApplication } from '@nestjs/common';
import { randomBytes } from 'crypto';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { TEST_SEED } from './helpers/seed';

describe('Camera/ROI configuration (UC-D01,D02)', () => {
  let app: INestApplication,
    prisma: PrismaService,
    admin: Session,
    staff: Session,
    cameraId: string,
    seatId: string;
  const http = () => request(app.getHttpServer());
  beforeAll(async () => {
    process.env.CAMERA_SECRET_KEY = randomBytes(32).toString('base64');
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    seatId = (await prisma.seat.findUniqueOrThrow({ where: { code: 'S-07' } })).id;
    await prisma.seatCurrentState.deleteMany({ where: { seatId } });
  });
  afterAll(async () => {
    await app?.close();
  });
  it('authenticates and denies Staff writes and camera source reads', async () => {
    await http().get('/api/v1/cameras').expect(401);
    await withSession(http().post('/api/v1/cameras'), staff).send({}).expect(403);
    await http().get('/api/v1/cameras').set('Cookie', staff.cookies).expect(403);
  });
  it('encrypts RTSP and never leaks source URI in response or audit/event', async () => {
    const source = 'rtsp://operator:PRIVATE_CAMERA_PASSWORD@camera.local/private?token=PRIVATE_CAMERA_TOKEN';
    const r = await withSession(http().post('/api/v1/cameras'), admin)
      .send({ code: 'cam-config', name: 'Camera thử nghiệm', sourceType: 'RTSP', sourceRef: source })
      .expect(201);
    cameraId = r.body.id;
    expect(r.body.sourceRefMasked).toBe('rtsp://***@camera.local/…');
    expect(JSON.stringify(r.body)).not.toMatch(/PRIVATE|sourceRefEncrypted/);
    const row = await prisma.camera.findUniqueOrThrow({ where: { id: cameraId } });
    expect(row.sourceRefEncrypted).not.toContain('PRIVATE');
    const audit = await prisma.auditLog.findMany({ where: { entityId: cameraId } });
    const events = await prisma.systemEvent.findMany({ where: { entityId: cameraId } });
    expect(
      JSON.stringify([...audit, ...events], (_, v) => (typeof v === 'bigint' ? String(v) : v)),
    ).not.toMatch(/PRIVATE|sourceRefEncrypted/);
    await withSession(http().post('/api/v1/cameras'), admin)
      .send({ code: 'cam-invalid', name: 'x', sourceType: 'RTSP', sourceRef: 'http://wrong' })
      .expect(422);
  });
  it('validates normalized polygon and persists ROI with audit', async () => {
    for (const polygon of [
      [
        [0, 0],
        [1, 1],
      ],
      [
        [0, 0],
        [1.5, 0],
        [0, 1],
      ],
      [
        [0, 0],
        [1, 1],
        [0, 1],
        [1, 0],
      ],
    ]) {
      await withSession(http().put('/api/v1/camera-seat-regions'), admin)
        .send({ cameraId, seatId, polygon })
        .expect(422);
    }
    const r = await withSession(http().put('/api/v1/camera-seat-regions'), admin)
      .send({
        cameraId,
        seatId,
        polygon: [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
      })
      .expect(200);
    expect(r.body.seatId).toBe(seatId);
    expect(
      (
        await http()
          .get(`/api/v1/camera-seat-regions?cameraId=${cameraId}`)
          .set('Cookie', admin.cookies)
          .expect(200)
      ).body[0].seat.code,
    ).toBe('S-07');
    expect(
      (await http().get('/api/v1/seat-states').set('Cookie', staff.cookies).expect(200)).body.find(
        (s: { seatCode: string }) => s.seatCode === 'S-07',
      ),
    ).toMatchObject({ occupancy: 'UNKNOWN' });
  });
  it('name-only or unchanged sourceType patches preserve health and occupied duration', async () => {
    const now = new Date();
    await prisma.camera.update({ where: { id: cameraId }, data: { health: 'OK', lastSeenAt: now } });
    const state = await prisma.seatCurrentState.create({
      data: {
        seatId,
        cameraId,
        occupancy: 'OCCUPIED',
        confidence: 0.9,
        lastObservedAt: now,
        stateSince: new Date(now.getTime() - 170000),
        occupiedSince: new Date(now.getTime() - 170000),
        source: 'SIMULATED',
      },
    });
    const response = await withSession(http().patch(`/api/v1/cameras/${cameraId}`), admin)
      .send({ name: 'Camera renamed', sourceType: 'RTSP' })
      .expect(200);
    expect(response.body.health).toBe('OK');
    expect(await prisma.seatCurrentState.findUnique({ where: { seatId } })).toEqual(state);
  });

  it('updates camera configuration; nonexistent IDs and invalid types are rejected', async () => {
    const r = await withSession(http().patch(`/api/v1/cameras/${cameraId}`), admin)
      .send({ status: 'DISABLED', name: 'Camera đã tắt' })
      .expect(200);
    expect(r.body).toMatchObject({ status: 'DISABLED', health: 'UNKNOWN' });
    await withSession(http().patch(`/api/v1/cameras/${cameraId}`), admin)
      .send({ sourceType: 'SIMULATED' })
      .expect(422);
    await withSession(http().patch('/api/v1/cameras/00000000-0000-4000-8000-000000000000'), admin)
      .send({ name: 'x' })
      .expect(404);
  });
});
