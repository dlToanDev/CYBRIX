import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { Clock } from '../src/common/clock';
import { FaultInjector } from '../src/common/testing/fault-injector';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { freeAllStations, freshCustomer, freshZone } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';

describe('End gaming session & payments (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let clock: Clock;
  let staff: Session;
  let staff2: Session;
  const http = () => request(app.getHttpServer());
  const k = (p = 'k') => `${p}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const station = (code: string) => prisma.station.findUniqueOrThrow({ where: { code } });
  const balance = async (customerId: string) => Number((await prisma.walletAccount.findUniqueOrThrow({ where: { customerId } })).balanceVnd);

  async function topUp(customerId: string, amountVnd: number) {
    await withSession(http().post(`/api/v1/wallets/${customerId}/top-ups`), staff)
      .set('Idempotency-Key', k('top'))
      .send({ amountVnd, method: 'CASH', cashReceivedConfirmed: true })
      .expect(201);
  }
  /** Mở phiên rồi lùi started_at `seconds` giây so với đồng hồ (đã đóng băng). */
  async function openFor(stationId: string, customerId: string | null, seconds: number) {
    const res = await withSession(http().post('/api/v1/gaming-sessions'), staff).send({ stationId, customerId }).expect(201);
    await prisma.gamingSession.update({ where: { id: res.body.id }, data: { startedAt: new Date(clock.now().getTime() - seconds * 1000) } });
    return res.body.id as string;
  }
  const end = (id: string, body: object, key: string | null = k('end'), s = staff) => {
    const r = withSession(http().post(`/api/v1/gaming-sessions/${id}/end`), s);
    return (key ? r.set('Idempotency-Key', key) : r).send(body);
  };

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    clock = app.get(Clock);
    await runSeed(prisma, TEST_SEED);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    staff2 = await loginAs(app, 'staff2', TEST_SEED.SEED_STAFF_PASSWORD);
  });
  beforeEach(async () => {
    await freeAllStations(prisma);
    const frozen = new Date();
    jest.spyOn(clock, 'now').mockImplementation(() => new Date(frozen));
  });
  afterEach(() => jest.restoreAllMocks());
  afterAll(async () => app.close());

  it('TC-03: phiên 90 phút giá 10000, ví 50000, WALLET → total 15000, ví 35000, 1 SESSION_CHARGE, 1 payment CONFIRMED', async () => {
    const c = await freshCustomer(prisma);
    await topUp(c.id, 50_000);
    const id = await openFor((await station('PC-02')).id, c.id, 5400);
    const res = await end(id, { paymentMethod: 'WALLET' }).expect(200);
    expect(res.body).toMatchObject({
      sessionId: id, activeSeconds: 5400, priceSnapshotVnd: 10_000, totalAmountVnd: 15_000,
      paymentStatus: 'CONFIRMED', walletBalanceVnd: 35_000, payment: { method: 'WALLET', status: 'CONFIRMED', amountVnd: 15_000 },
    });
    expect(await balance(c.id)).toBe(35_000);
    expect(await prisma.walletTransaction.count({ where: { walletId: c.wallet!.id, type: 'SESSION_CHARGE' } })).toBe(1);
    expect(await prisma.payment.count({ where: { sessionId: id } })).toBe(1);
    const s = await prisma.gamingSession.findUniqueOrThrow({ where: { id } });
    expect(s).toMatchObject({ status: 'ENDED', activeSeconds: 5400, paymentStatus: 'CONFIRMED' });
    expect(Number(s.totalAmountVnd)).toBe(15_000);
    expect(await prisma.systemEvent.count({ where: { eventType: 'SESSION_ENDED', entityId: id } })).toBe(1);
    expect(await prisma.systemEvent.count({ where: { eventType: 'PAYMENT_CONFIRMED', entityId: res.body.payment.id } })).toBe(1);
  });

  it('preview-settlement: chỉ đọc, cùng công thức với end', async () => {
    const c = await freshCustomer(prisma);
    await topUp(c.id, 20_000);
    const id = await openFor((await station('PC-03')).id, c.id, 3600);
    const p = await http().get(`/api/v1/gaming-sessions/${id}/preview-settlement`).set('Cookie', staff.cookies).expect(200);
    expect(p.body).toEqual({ sessionId: id, activeSeconds: 3600, priceSnapshotVnd: 10_000, estimatedAmountVnd: 10_000, walletBalanceVnd: 20_000 });
    expect((await prisma.gamingSession.findUniqueOrThrow({ where: { id } })).status).toBe('ACTIVE');
  });

  it('TC-04 / SEC-07: 2 request end song song (key khác nhau) → cả hai 200, cùng totalAmount, ví chỉ trừ 1 lần', async () => {
    const c = await freshCustomer(prisma);
    await topUp(c.id, 50_000);
    const id = await openFor((await station('PC-04')).id, c.id, 5400);
    const [a, b] = await Promise.all([end(id, { paymentMethod: 'WALLET' }), end(id, { paymentMethod: 'WALLET' }, k('end'), staff2)]);
    expect([a.status, b.status]).toEqual([200, 200]);
    expect(a.body.totalAmountVnd).toBe(15_000);
    expect(b.body.totalAmountVnd).toBe(15_000);
    expect(await balance(c.id)).toBe(35_000);
    expect(await prisma.walletTransaction.count({ where: { walletId: c.wallet!.id, type: 'SESSION_CHARGE' } })).toBe(1);
    expect(await prisma.payment.count({ where: { sessionId: id } })).toBe(1);
  });

  it('gửi lại end với cùng key → replayed, không bản ghi mới', async () => {
    const c = await freshCustomer(prisma);
    await topUp(c.id, 50_000);
    const id = await openFor((await station('PC-05')).id, c.id, 600);
    const key = k('end');
    const a = await end(id, { paymentMethod: 'WALLET' }, key).expect(200);
    const b = await end(id, { paymentMethod: 'WALLET' }, key).expect(200);
    expect(b.headers['idempotent-replayed']).toBe('true');
    expect(b.body.totalAmountVnd).toBe(a.body.totalAmountVnd);
    expect(b.body.payment.id).toBe(a.body.payment.id);
    expect(await prisma.walletTransaction.count({ where: { walletId: c.wallet!.id, type: 'SESSION_CHARGE' } })).toBe(1);
  });

  it('ví 5000 < phí 15000 → PENDING, amountDueVnd 15000, số dư vẫn 5000 (không âm, không trừ một phần)', async () => {
    const c = await freshCustomer(prisma);
    await topUp(c.id, 5_000);
    const id = await openFor((await station('PC-06')).id, c.id, 5400);
    const res = await end(id, { paymentMethod: 'WALLET' }).expect(200);
    expect(res.body).toMatchObject({ totalAmountVnd: 15_000, paymentStatus: 'PENDING', amountDueVnd: 15_000, payment: { method: 'DEFERRED', status: 'PENDING' } });
    expect(await balance(c.id)).toBe(5_000);
    expect(await prisma.walletTransaction.count({ where: { walletId: c.wallet!.id, type: 'SESSION_CHARGE' } })).toBe(0);
  });

  it('CASH thiếu cashReceivedConfirmed → 422, phiên vẫn ACTIVE; có xác nhận → CONFIRMED', async () => {
    const id = await openFor((await station('PC-07')).id, null, 1800);
    const res = await end(id, { paymentMethod: 'CASH' }).expect(422);
    expect(res.body.error.code).toBe('CASH_NOT_CONFIRMED');
    expect((await prisma.gamingSession.findUniqueOrThrow({ where: { id } })).status).toBe('ACTIVE');
    const ok = await end(id, { paymentMethod: 'CASH', cashReceivedConfirmed: true }).expect(200);
    expect(ok.body).toMatchObject({ totalAmountVnd: 5_000, paymentStatus: 'CONFIRMED', payment: { method: 'CASH', status: 'CONFIRMED' } });
  });

  it('khách vãng lai + WALLET → 422; DEFERRED → PENDING', async () => {
    const id = await openFor((await station('PC-08')).id, null, 1800);
    const res = await end(id, { paymentMethod: 'WALLET' }).expect(422);
    expect(res.body.error.code).toBe('WALLET_REQUIRES_CUSTOMER');
    const d = await end(id, { paymentMethod: 'DEFERRED' }).expect(200);
    expect(d.body).toMatchObject({ paymentStatus: 'PENDING', amountDueVnd: 5_000, payment: { method: 'DEFERRED', status: 'PENDING' } });
  });

  it('thiếu Idempotency-Key → 400; phiên không tồn tại → 404; paymentMethod lạ → 422', async () => {
    const id = await openFor((await station('PC-09')).id, null, 60);
    await end(id, { paymentMethod: 'CASH', cashReceivedConfirmed: true }, null).expect(400);
    await end('00000000-0000-4000-8000-000000000000', { paymentMethod: 'DEFERRED' }).expect(404);
    await end(id, { paymentMethod: 'BITCOIN' }).expect(422);
  });

  it('phí 0 (0 giây) → không tạo payment, paymentStatus CONFIRMED', async () => {
    const id = await openFor((await station('PC-10')).id, null, 0);
    const res = await end(id, { paymentMethod: 'DEFERRED' }).expect(200);
    expect(res.body).toMatchObject({ totalAmountVnd: 0, paymentStatus: 'CONFIRMED', payment: null });
    expect(await prisma.payment.count({ where: { sessionId: id } })).toBe(0);
  });

  it('TC-14: fault sau ledger → 500 INTERNAL; phiên vẫn ACTIVE, số dư không đổi, không payment, không SESSION_ENDED', async () => {
    const c = await freshCustomer(prisma);
    await topUp(c.id, 50_000);
    const id = await openFor((await station('PC-11')).id, c.id, 5400);
    app.get(FaultInjector).arm('session.end.afterLedger');
    const res = await end(id, { paymentMethod: 'WALLET' }).expect(500);
    expect(res.body.error.code).toBe('INTERNAL');
    expect((await prisma.gamingSession.findUniqueOrThrow({ where: { id } })).status).toBe('ACTIVE');
    expect(await balance(c.id)).toBe(50_000);
    expect(await prisma.payment.count({ where: { sessionId: id } })).toBe(0);
    expect(await prisma.walletTransaction.count({ where: { walletId: c.wallet!.id, type: 'SESSION_CHARGE' } })).toBe(0);
    expect(await prisma.systemEvent.count({ where: { eventType: 'SESSION_ENDED', entityId: id } })).toBe(0);
    // thử lại sau sự cố → thành công bình thường
    await end(id, { paymentMethod: 'WALLET' }).expect(200);
    expect(await balance(c.id)).toBe(35_000);
  });

  it('snapshot giá: đổi giá zone lên 20000 giữa phiên → phí vẫn tính 10000/giờ', async () => {
    const { zone, station: st } = await freshZone(prisma, 10_000);
    const id = await openFor(st.id, null, 3600);
    const admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
    await withSession(http().post('/api/v1/pricing-rules'), admin)
      .send({ zoneId: zone.id, pricePerHourVnd: 20_000, startsAt: new Date(clock.now().getTime() - 1000).toISOString() })
      .expect(201);
    const res = await end(id, { paymentMethod: 'CASH', cashReceivedConfirmed: true }).expect(200);
    expect(res.body).toMatchObject({ priceSnapshotVnd: 10_000, totalAmountVnd: 10_000 });
  });

  it('Review Focus #1: top-up 20000 và end WALLET 15000 đồng thời, ví đầu 0 → (5000, CONFIRMED) hoặc (20000, PENDING); không âm; ledger khớp', async () => {
    const c = await freshCustomer(prisma);
    const id = await openFor((await station('PC-12')).id, c.id, 5400);
    const [, endRes] = await Promise.all([topUp(c.id, 20_000), end(id, { paymentMethod: 'WALLET' }).expect(200)]);
    const bal = await balance(c.id);
    const charges = await prisma.walletTransaction.count({ where: { walletId: c.wallet!.id, type: 'SESSION_CHARGE' } });
    if (endRes.body.paymentStatus === 'CONFIRMED') {
      expect([bal, charges]).toEqual([5_000, 1]);
    } else {
      expect([bal, charges, endRes.body.paymentStatus]).toEqual([20_000, 0, 'PENDING']);
    }
    const sum = await prisma.walletTransaction.aggregate({ where: { walletId: c.wallet!.id }, _sum: { amountVnd: true } });
    expect(Number(sum._sum.amountVnd)).toBe(bal);
  });

  it('confirm payment PENDING bằng CASH → CONFIRMED (phiên cập nhật paymentStatus); confirm lần 2 → replayed', async () => {
    const id = await openFor((await station('PC-13')).id, null, 3600);
    const ended = await end(id, { paymentMethod: 'DEFERRED' }).expect(200);
    const pid = ended.body.payment.id;
    const confirm = () =>
      withSession(http().post(`/api/v1/payments/${pid}/confirm`), staff).set('Idempotency-Key', k('pay')).send({ method: 'CASH', cashReceivedConfirmed: true });
    const a = await confirm().expect(200);
    expect(a.body).toMatchObject({ id: pid, method: 'CASH', status: 'CONFIRMED', amountVnd: 10_000 });
    expect((await prisma.gamingSession.findUniqueOrThrow({ where: { id } })).paymentStatus).toBe('CONFIRMED');
    const b = await confirm().expect(200);
    expect(b.headers['idempotent-replayed']).toBe('true');
    expect(await prisma.systemEvent.count({ where: { eventType: 'PAYMENT_CONFIRMED', entityId: pid } })).toBe(1);
    await withSession(http().post(`/api/v1/payments/${pid}/confirm`), staff).set('Idempotency-Key', k('pay')).send({ method: 'CASH' }).expect(422);
  });

  it('phiên đã ENDED: preview → 409 SESSION_NOT_OPEN; GET /payments?status=PENDING liệt kê khoản chờ', async () => {
    const id = await openFor((await station('PC-15')).id, null, 3600);
    await end(id, { paymentMethod: 'DEFERRED' }).expect(200);
    const p = await http().get(`/api/v1/gaming-sessions/${id}/preview-settlement`).set('Cookie', staff.cookies).expect(409);
    expect(p.body.error.code).toBe('SESSION_NOT_OPEN');
    const list = await http().get('/api/v1/payments?status=PENDING').set('Cookie', staff.cookies).expect(200);
    expect(list.body.items.some((x: { sessionId: string }) => x.sessionId === id)).toBe(true);
  });

  it('Review F3: GET /payments trả stationCode + customerName để nhân viên phân biệt khoản nợ', async () => {
    const c = await freshCustomer(prisma, 'Khách nợ');
    const id = await openFor((await station('PC-16')).id, c.id, 3600);
    const ended = await end(id, { paymentMethod: 'DEFERRED' }).expect(200);
    const list = await http().get('/api/v1/payments?status=PENDING').set('Cookie', staff.cookies).expect(200);
    const row = list.body.items.find((x: { id: string }) => x.id === ended.body.payment.id);
    expect(row).toMatchObject({ stationCode: 'PC-16', customerName: c.displayName, sessionId: id });
  });
});
