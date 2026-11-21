import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { freeAllStations } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';

describe('Customer scope & IDOR (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let staff: Session;
  let c1: Session;
  let c2: Session;
  const http = () => request(app.getHttpServer());
  const ids = {} as { c1Customer: string; c2Customer: string; c1Tx: string; c2Tx: string; c2Session: string; c2Payment: string };
  const k = (p: string) => `${p}-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  async function topUp(customerId: string, amountVnd: number): Promise<string> {
    const r = await withSession(http().post(`/api/v1/wallets/${customerId}/top-ups`), staff)
      .set('Idempotency-Key', k('idor'))
      .send({ amountVnd, method: 'CASH', cashReceivedConfirmed: true })
      .expect(201);
    return r.body.transaction.id;
  }

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    await freeAllStations(prisma);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    c1 = await loginAs(app, 'customer01', TEST_SEED.SEED_CUSTOMER_PASSWORD);
    c2 = await loginAs(app, 'customer02', TEST_SEED.SEED_CUSTOMER_PASSWORD);
    const cust = async (u: string) => (await prisma.customer.findFirstOrThrow({ where: { user: { username: u } } })).id;
    ids.c1Customer = await cust('customer01');
    ids.c2Customer = await cust('customer02');
    ids.c1Tx = await topUp(ids.c1Customer, 10_000);
    ids.c2Tx = await topUp(ids.c2Customer, 20_000);
    const st = await prisma.station.findUniqueOrThrow({ where: { code: 'PC-22' } });
    const s = await withSession(http().post('/api/v1/gaming-sessions'), staff).send({ stationId: st.id, customerId: ids.c2Customer }).expect(201);
    ids.c2Session = s.body.id;
    await prisma.gamingSession.update({ where: { id: s.body.id }, data: { startedAt: new Date(Date.now() - 3_600_000) } });
    const e = await withSession(http().post(`/api/v1/gaming-sessions/${s.body.id}/end`), staff)
      .set('Idempotency-Key', k('end'))
      .send({ paymentMethod: 'DEFERRED' })
      .expect(200);
    ids.c2Payment = e.body.payment.id;
  });
  afterAll(async () => app.close());

  it('GET /me (Customer) trả customer + walletBalanceVnd; Staff không có customer', async () => {
    const me = await http().get('/api/v1/me').set('Cookie', c1.cookies).expect(200);
    expect(me.body).toMatchObject({ user: { username: 'customer01', role: 'CUSTOMER' }, customer: { id: ids.c1Customer, displayName: 'Khách demo 01' } });
    expect(me.body.walletBalanceVnd).toBeGreaterThanOrEqual(10_000);
    const st = await http().get('/api/v1/me').set('Cookie', staff.cookies).expect(200);
    expect(st.body).toMatchObject({ customer: null, walletBalanceVnd: null });
  });

  it('GET /me/transactions và /me/sessions chỉ trả dữ liệu của chính mình', async () => {
    const t1 = await http().get('/api/v1/me/transactions').set('Cookie', c1.cookies).expect(200);
    expect(t1.body.items.map((t: { id: string }) => t.id)).toContain(ids.c1Tx);
    expect(t1.body.items.map((t: { id: string }) => t.id)).not.toContain(ids.c2Tx);
    const s1 = await http().get('/api/v1/me/sessions').set('Cookie', c1.cookies).expect(200);
    expect(s1.body.items.map((s: { id: string }) => s.id)).not.toContain(ids.c2Session);
    const s2 = await http().get('/api/v1/me/sessions').set('Cookie', c2.cookies).expect(200);
    expect(s2.body.items[0]).toMatchObject({ id: ids.c2Session, status: 'ENDED', totalAmountVnd: 15_000, paymentStatus: 'PENDING' }); // PC-22 = VIP 15.000đ/giờ × 1 giờ
  });

  it('customer01 xem giao dịch của chính mình → 200', async () => {
    const res = await http().get(`/api/v1/transactions/${ids.c1Tx}`).set('Cookie', c1.cookies).expect(200);
    expect(res.body).toMatchObject({ id: ids.c1Tx, type: 'TOP_UP', amountVnd: 10_000 });
  });

  it('TC-07 / SEC-02: customer01 GET /transactions/<id của customer02> → 404, body chỉ có error', async () => {
    const res = await http().get(`/api/v1/transactions/${ids.c2Tx}`).set('Cookie', c1.cookies).expect(404);
    expect(Object.keys(res.body)).toEqual(['error']);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(JSON.stringify(res.body)).not.toMatch(/20000|walletId|customer/);
    const missing = await http().get('/api/v1/transactions/00000000-0000-4000-8000-000000000000').set('Cookie', c1.cookies).expect(404);
    expect({ ...missing.body.error, requestId: undefined }).toEqual({ ...res.body.error, requestId: undefined });
  });

  it('customer01 GET /transactions?customerId=<02> → 403; Staff → 200', async () => {
    await http().get(`/api/v1/transactions?customerId=${ids.c2Customer}`).set('Cookie', c1.cookies).expect(403);
    const res = await http().get(`/api/v1/transactions?customerId=${ids.c2Customer}&type=TOP_UP`).set('Cookie', staff.cookies).expect(200);
    expect(res.body.items.map((t: { id: string }) => t.id)).toContain(ids.c2Tx);
    expect(res.body.items.every((t: { type: string }) => t.type === 'TOP_UP')).toBe(true);
  });

  it('Staff xem được giao dịch bất kỳ qua /transactions/:id', async () => {
    await http().get(`/api/v1/transactions/${ids.c2Tx}`).set('Cookie', staff.cookies).expect(200);
  });

  it('Review Focus #4: mọi route GET có :id với cookie customer01 + id của 02 → không trả 200', async () => {
    const routes = [
      `/api/v1/customers/${ids.c2Customer}`,
      `/api/v1/gaming-sessions/${ids.c2Session}`,
      `/api/v1/gaming-sessions/${ids.c2Session}/preview-settlement`,
      `/api/v1/payments/${ids.c2Payment}`,
      `/api/v1/transactions/${ids.c2Tx}`,
      `/api/v1/stations/${(await prisma.station.findUniqueOrThrow({ where: { code: 'PC-22' } })).id}`,
      `/api/v1/users/${(await prisma.user.findUniqueOrThrow({ where: { username: 'customer02' } })).id}`,
    ];
    for (const path of routes) {
      const res = await http().get(path).set('Cookie', c1.cookies);
      expect({ path, ok: [403, 404].includes(res.status) }).toEqual({ path, ok: true });
      expect(JSON.stringify(res.body)).not.toContain('Khách demo 02');
    }
  });

  it('Customer không gọi được thao tác ghi của nhân viên', async () => {
    await withSession(http().post(`/api/v1/wallets/${ids.c1Customer}/top-ups`), c1)
      .set('Idempotency-Key', k('self'))
      .send({ amountVnd: 10_000, method: 'CASH', cashReceivedConfirmed: true })
      .expect(403);
    await withSession(http().post(`/api/v1/payments/${ids.c2Payment}/confirm`), c2)
      .set('Idempotency-Key', k('self'))
      .send({ method: 'CASH', cashReceivedConfirmed: true })
      .expect(403);
  });
});
