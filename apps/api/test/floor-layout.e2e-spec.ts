import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { TEST_SEED } from './helpers/seed';

describe('Room setup and physical layout (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let admin: Session;
  let staff: Session;
  let zoneId: string;
  let seq = 0;
  const http = () => request(app.getHttpServer());
  const post = (path: string, body: object, session = admin) =>
    withSession(http().post(`/api/v1${path}`), session).send(body);
  const put = (body: object, session = admin) =>
    withSession(http().put(`/api/v1/zones/${zoneId}/layout`), session).send(body);
  const floor = async () =>
    (await http().get('/api/v1/floor-plan').set('Cookie', staff.cookies).expect(200)).body;
  const batch = (prefix: string, count = 2) => ({ zoneId, prefix, startNumber: 1, count });

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
  });
  beforeEach(async () => {
    seq++;
    const z = await post('/zones', { code: `ROOM-${seq}`, name: `Phòng ${seq}` }).expect(201);
    zoneId = z.body.id;
  });
  afterAll(async () => app.close());

  it('shows a newly created empty room before machines are added', async () => {
    const z = (await floor()).zones.find((item: { id: string }) => item.id === zoneId);
    expect(z).toMatchObject({ id: zoneId, stations: [], layoutVersion: 0, floorLayout: {} });
  });

  it('creates machines and one assigned seat per machine, with audit entries', async () => {
    const res = await post('/stations/bulk', batch('ROOMPC', 3)).expect(201);
    expect(res.body.map((s: { code: string }) => s.code)).toEqual(['ROOMPC-01', 'ROOMPC-02', 'ROOMPC-03']);
    expect(res.body[0]).toMatchObject({ zoneId, seat: { code: 'S-ROOMPC-01' } });
    expect(await prisma.seat.count({ where: { zoneId, stationId: { not: null } } })).toBe(3);
    expect(
      await prisma.auditLog.count({
        where: { action: 'STATION_CHANGED', entityId: { in: res.body.map((s: { id: string }) => s.id) } },
      }),
    ).toBe(3);
  });

  it('rolls back the entire batch, seats and audit when a later machine code conflicts', async () => {
    await post('/stations', { zoneId, code: 'ROLL-02', name: 'Máy đã có' }).expect(201);
    const auditBefore = await prisma.auditLog.count();
    await post('/stations/bulk', batch('ROLL', 3)).expect(409);
    expect(await prisma.station.count({ where: { zoneId } })).toBe(1);
    expect(await prisma.seat.count({ where: { zoneId } })).toBe(0);
    expect(await prisma.auditLog.count()).toBe(auditBefore);
  });

  it('rejects staff writes and invalid batch sizes', async () => {
    await post('/stations/bulk', batch('DENY'), staff).expect(403);
    await put({ columns: 3, rows: 2, version: 0, placements: [] }, staff).expect(403);
    await post('/stations/bulk', batch('BAD', 101)).expect(422);
    await post('/stations/bulk', batch('BAD', 0)).expect(422);
    expect(await prisma.station.count({ where: { zoneId } })).toBe(0);
  });

  it('persists positions with aisles and rejects a stale version without overwriting', async () => {
    const created = await post('/stations/bulk', batch('POS')).expect(201);
    const placements = [
      { stationId: created.body[0].id, row: 0, column: 0 },
      { stationId: created.body[1].id, row: 1, column: 3 },
    ];
    const layout = { columns: 4, rows: 3, version: 0, placements };
    await put(layout).expect(200);
    const z = (await floor()).zones.find((item: { id: string }) => item.id === zoneId);
    expect(z).toMatchObject({ layoutVersion: 1, floorLayout: { columns: 4, rows: 3, placements } });
    await put({ ...layout, rows: 4 }).expect(409);
    expect((await prisma.zone.findUniqueOrThrow({ where: { id: zoneId } })).floorLayout).toEqual({
      columns: 4,
      rows: 3,
      placements,
    });
  });

  it('rejects duplicate cells, out-of-bounds coordinates and foreign machines', async () => {
    const created = await post('/stations/bulk', batch('BOUND')).expect(201);
    const a = { stationId: created.body[0].id, row: 0, column: 0 };
    const b = { stationId: created.body[1].id, row: 0, column: 1 };
    const layout = { columns: 3, rows: 2, version: 0, placements: [a, b] };
    await put({ ...layout, placements: [a, { ...b, column: 0 }] }).expect(422);
    await put({ ...layout, placements: [a, { ...b, column: 3 }] }).expect(422);
    await put({ ...layout, placements: [a, { ...b, row: -1 }] }).expect(422);
    const foreign = await prisma.station.findUniqueOrThrow({ where: { code: 'PC-01' } });
    await put({ ...layout, placements: [a, { ...b, stationId: foreign.id }] }).expect(422);
    expect((await prisma.zone.findUniqueOrThrow({ where: { id: zoneId } })).layoutVersion).toBe(0);
  });

  it('rejects a layout that omits a machine added after editing began', async () => {
    const created = await post('/stations/bulk', batch('ADDED', 1)).expect(201);
    await post('/stations', { zoneId, code: 'ADDED-02', name: 'Máy thêm sau' }).expect(201);
    await put({
      columns: 3,
      rows: 2,
      version: 0,
      placements: [{ stationId: created.body[0].id, row: 0, column: 0 }],
    }).expect(409);
  });
});
