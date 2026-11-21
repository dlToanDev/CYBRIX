import { INestApplication } from '@nestjs/common';
import http from 'http';
import type { AddressInfo } from 'net';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { freeAllStations } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';

/** Mở kết nối SSE, gom text nhận được. */
function openSse(port: number, cookies: string[]) {
  let buf = '';
  let status = 0;
  let contentType = '';
  const req = http.get({ host: '127.0.0.1', port, path: '/api/v1/stream', headers: { Cookie: cookies.join('; '), Accept: 'text/event-stream' } }, (res) => {
    status = res.statusCode ?? 0;
    contentType = String(res.headers['content-type'] ?? '');
    res.setEncoding('utf8');
    res.on('data', (d: string) => (buf += d));
  });
  req.on('error', () => undefined);
  return { text: () => buf, status: () => status, contentType: () => contentType, close: () => req.destroy() };
}

async function waitFor(cond: () => boolean, ms: number): Promise<boolean> {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (cond()) return true;
    await new Promise((r) => setTimeout(r, 25));
  }
  return cond();
}

describe('SSE stream (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let staff: Session;
  let customer: Session;
  let port: number;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    await freeAllStations(prisma);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    customer = await loginAs(app, 'customer01', TEST_SEED.SEED_CUSTOMER_PASSWORD);
    const server = app.getHttpServer() as http.Server;
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r()));
    port = (server.address() as AddressInfo).port;
  });
  afterAll(async () => app.close());

  it('không đăng nhập → 401; Customer → 403', async () => {
    await request(app.getHttpServer()).get('/api/v1/stream').expect(401);
    await request(app.getHttpServer()).get('/api/v1/stream').set('Cookie', customer.cookies).expect(403);
  });

  it('nhận event station.updated trong ≤ 2 s sau khi mở phiên', async () => {
    const sse = openSse(port, staff.cookies);
    try {
      expect(await waitFor(() => sse.status() === 200, 2000)).toBe(true);
      expect(sse.contentType()).toMatch(/text\/event-stream/);
      const st = await prisma.station.findUniqueOrThrow({ where: { code: 'PC-20' } });
      const t0 = Date.now();
      await withSession(request(app.getHttpServer()).post('/api/v1/gaming-sessions'), staff).send({ stationId: st.id, customerId: null }).expect(201);
      expect(await waitFor(() => sse.text().includes('event: station.updated'), 2000)).toBe(true);
      expect(Date.now() - t0).toBeLessThanOrEqual(2000);
      const data = sse.text().split('\n').find((l) => l.startsWith('data: ') && l.includes(st.id));
      expect(JSON.parse(data!.slice(6))).toMatchObject({ stationId: st.id });
    } finally {
      sse.close();
    }
  });
});
