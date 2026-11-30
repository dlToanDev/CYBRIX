import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { freeAllStations, freshZone } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';

type PreviewStation = {
  code: string;
  name: string;
  row: number;
  column: number;
  available: boolean;
  maintenance: boolean;
};
type Preview = {
  zones: { code: string; name: string; columns: number; rows: number; stations: PreviewStation[] }[];
};
const find = (room: Preview, code: string) =>
  room.zones.flatMap((z) => z.stations).find((s) => s.code === code)!;

describe('3D client room before login (e2e)', () => {
  let app: INestApplication;
  let db: PrismaService;
  let staff: Session;
  let customer: Session;
  let customerId: string;
  const http = () => request(app.getHttpServer());
  const preview = async (): Promise<Preview> => (await http().get('/api/v1/client/room').expect(200)).body;
  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(PrismaService);
    await runSeed(db, TEST_SEED);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    customer = await loginAs(app, 'customer01', TEST_SEED.SEED_CUSTOMER_PASSWORD);
    customerId = (await db.customer.findFirstOrThrow({ where: { user: { username: 'customer01' } } })).id;
  });
  beforeEach(async () => freeAllStations(db));
  afterAll(async () => app?.close());

  it('exposes only preview geometry and availability; viewing creates no login, gaming session, or financial transaction', async () => {
    const before = await Promise.all([
      db.authSession.count(),
      db.gamingSession.count(),
      db.walletTransaction.count(),
    ]);
    const response = await http().get('/api/v1/client/room').expect(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['set-cookie']).toBeUndefined();
    expect(Object.keys(response.body).sort()).toEqual(['generatedAt', 'zones']);
    for (const zone of response.body.zones) {
      expect(Object.keys(zone).sort()).toEqual(['code', 'columns', 'name', 'rows', 'stations']);
      for (const s of zone.stations)
        expect(Object.keys(s).sort()).toEqual(['available', 'code', 'column', 'maintenance', 'name', 'row']);
    }
    const after = await Promise.all([
      db.authSession.count(),
      db.gamingSession.count(),
      db.walletTransaction.count(),
    ]);
    expect(after).toEqual(before);
    await http().get('/api/v1/client/room/current').expect(401);
    await http().post('/api/v1/client/connect').send({ stationCode: 'PC-01' }).expect(401);
    await http().get('/api/v1/floor-plan').expect(401);
  });

  it('uses saved positions and fills newly added machines without exposing internal station IDs', async () => {
    const { zone, station } = await freshZone(db);
    const added = await db.station.create({
      data: { zoneId: zone.id, code: `${zone.code}-NEW`, name: 'Máy mới' },
    });
    await db.zone.update({
      where: { id: zone.id },
      data: {
        floorLayout: { columns: 3, rows: 2, placements: [{ stationId: station.id, row: 1, column: 2 }] },
      },
    });
    const room = await preview();
    const found = room.zones.find((z) => z.code === zone.code)!;
    expect(found).toMatchObject({ columns: 3, rows: 2 });
    expect(find(room, station.code)).toMatchObject({ row: 1, column: 2, available: true });
    expect(find(room, added.code)).toMatchObject({ row: 0, column: 0, available: true });
    expect(JSON.stringify(found)).not.toContain(station.id);
  });

  it('shows occupied/maintenance machines as unavailable anonymously and lets only the owner resume an existing session', async () => {
    const { station } = await freshZone(db);
    const opened = await withSession(http().post('/api/v1/gaming-sessions'), staff)
      .send({ stationId: station.id, customerId })
      .expect(201);
    expect(find(await preview(), station.code)).toMatchObject({ available: false, maintenance: false });
    const own = await http().get('/api/v1/client/room/current').set('Cookie', customer.cookies).expect(200);
    expect(find(own.body, station.code).available).toBe(true);
    expect(JSON.stringify(own.body)).not.toContain(opened.body.id);
    const other = await loginAs(app, 'customer02', TEST_SEED.SEED_CUSTOMER_PASSWORD);
    const foreign = await http().get('/api/v1/client/room/current').set('Cookie', other.cookies).expect(200);
    expect(find(foreign.body, station.code).available).toBe(false);
    await http().get('/api/v1/client/room/current').set('Cookie', staff.cookies).expect(403);
    await db.gamingSession.update({
      where: { id: opened.body.id },
      data: { status: 'ENDED', endedAt: new Date() },
    });
    await db.station.update({ where: { id: station.id }, data: { maintenanceStatus: 'MAINTENANCE' } });
    expect(find(await preview(), station.code)).toMatchObject({ available: false, maintenance: true });
  });

  it('revalidates a machine claimed after preview, and still requires CSRF for an authenticated connect', async () => {
    const { station } = await freshZone(db);
    expect(find(await preview(), station.code).available).toBe(true);
    await withSession(http().post('/api/v1/wallets/' + customerId + '/top-ups'), staff)
      .set('Idempotency-Key', randomUUID())
      .send({ amountVnd: 50_000, method: 'CASH', cashReceivedConfirmed: true })
      .expect(201);
    const occupied = await withSession(http().post('/api/v1/gaming-sessions'), staff)
      .send({ stationId: station.id, customerId: null })
      .expect(201);
    await http()
      .post('/api/v1/client/connect')
      .set('Cookie', customer.cookies)
      .send({ stationCode: station.code })
      .expect(403);
    const response = await withSession(http().post('/api/v1/client/connect'), customer)
      .send({ stationCode: station.code })
      .expect(409);
    expect(response.body.error.code).toBe('STATION_BUSY');
    expect(await db.gamingSession.count({ where: { stationId: station.id, status: 'ACTIVE' } })).toBe(1);
    expect(
      (await db.gamingSession.findUniqueOrThrow({ where: { id: occupied.body.id } })).customerId,
    ).toBeNull();
  });
});
