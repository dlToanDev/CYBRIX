import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { generateQR } from 'vietqr';
import { runSeed } from '../prisma/seed-lib';
import { PrismaService } from '../src/prisma/prisma.service';
import { LedgerService } from '../src/modules/wallet/ledger.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { freshCustomer, freshZone } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';

describe('Bank QR payments (e2e)', () => {
  let app: INestApplication;
  let db: PrismaService;
  let admin: Session;
  let staff: Session;
  let member: Session;
  const http = () => request(app.getHttpServer());
  const config = {
    enabled: true,
    bankBin: '970436',
    accountNumber: '0012345678901',
    accountName: 'NGUYEN VAN TEST',
  };
  const post = (path: string, body: object = {}, actor = staff, key = randomUUID()) =>
    withSession(http().post(`/api/v1/qr-payments${path}`), actor)
      .set('Idempotency-Key', key)
      .send(body);
  const topUp = (id: string, key = randomUUID(), amountVnd = 50_000) =>
    post(`/top-ups/${id}`, { amountVnd }, staff, key);
  const confirm = (id: string, bankReference = randomUUID(), actor = staff) =>
    post(`/${id}/confirm`, { transferReceivedConfirmed: true, bankReference }, actor);
  const balance = async (customerId: string) =>
    Number((await db.walletAccount.findUniqueOrThrow({ where: { customerId } })).balanceVnd);
  const settings = () => withSession(http().get('/api/v1/qr-payments/settings'), admin);
  const save = async (patch = {}) => {
    const current = await settings();
    return withSession(http().put('/api/v1/qr-payments/settings'), admin).send({
      ...config,
      version: current.body.version,
      ...patch,
    });
  };
  async function pendingInvoice() {
    const { station } = await freshZone(db);
    const price = await db.pricingRule.findFirstOrThrow({ where: { zoneId: station.zoneId } });
    const s = await db.gamingSession.create({
      data: {
        stationId: station.id,
        status: 'ENDED',
        startedAt: new Date(),
        endedAt: new Date(),
        activeSeconds: 5400,
        priceSnapshotVnd: 10_000,
        totalAmountVnd: 15_000n,
        paymentStatus: 'PENDING',
        openedBy: 'test',
        pricingRuleId: price.id,
      },
    });
    return db.payment.create({
      data: { sessionId: s.id, method: 'DEFERRED', amountVnd: 15_000n, status: 'PENDING' },
    });
  }
  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(PrismaService);
    await runSeed(db, TEST_SEED);
    admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    member = await loginAs(app, 'customer01', TEST_SEED.SEED_CUSTOMER_PASSWORD);
  });
  afterAll(async () => app?.close());

  it('disabled by default; no QR or wallet mutation without configured receiving account', async () => {
    expect((await settings()).body).toMatchObject({ enabled: false, version: 0 });
    const c = await freshCustomer(db);
    const r = await topUp(c.id).expect(409);
    expect(r.body.error.code).toBe('QR_NOT_CONFIGURED');
    expect(await balance(c.id)).toBe(0);
    expect(await db.qrTransfer.count()).toBe(0);
  });

  it('only Admin configures; normalizes name, preserves leading zeroes and detects stale version', async () => {
    await withSession(http().put('/api/v1/qr-payments/settings'), staff)
      .send({ ...config, version: 0 })
      .expect(403);
    await withSession(http().put('/api/v1/qr-payments/settings'), member)
      .send({ ...config, version: 0 })
      .expect(403);
    await save({ bankBin: '000000' }).then((r) => expect(r.status).toBe(422));
    const r = await save({ accountName: 'Nguyễn Văn Test' });
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({
      accountName: 'NGUYEN VAN TEST',
      accountNumber: config.accountNumber,
      version: 1,
    });
    await withSession(http().put('/api/v1/qr-payments/settings'), admin)
      .send({ ...config, version: 0 })
      .expect(409);
    const banks = await withSession(http().get('/api/v1/qr-payments/banks'), staff).expect(200);
    expect(banks.body).toContainEqual(expect.objectContaining({ bin: '970436' }));
  });

  it('creates real offline VietQR with exact amount/reference, no credit before confirmation; create replay uses same intent', async () => {
    const c = await freshCustomer(db);
    const key = randomUUID();
    const r = await topUp(c.id, key).expect(201);
    expect(r.body).toMatchObject({
      status: 'PENDING',
      amountVnd: 50_000,
      accountNumber: config.accountNumber,
      canPay: true,
    });
    expect(r.body.reference).toMatch(/^CG[A-F0-9]{20}$/);
    expect(r.body.qrPayload).toContain('540550000');
    expect(r.body.qrPayload).toContain(r.body.reference);
    expect(r.body.qrPayload).toContain(config.accountNumber);
    expect(r.body.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(await balance(c.id)).toBe(0);
    expect(await db.walletTransaction.count({ where: { walletId: c.wallet!.id } })).toBe(0);
    const again = await topUp(c.id, key).expect(201);
    expect(again.body.id).toBe(r.body.id);
    expect(again.headers['idempotent-replayed']).toBe('true');
    await topUp(c.id, key, 60_000).expect(422);
    await save({ accountNumber: '9999999999' });
    const old = await withSession(http().get(`/api/v1/qr-payments/${r.body.id}`), staff).expect(200);
    expect(old.headers['cache-control']).toBe('no-store');
    expect(old.body.accountNumber).toBe(config.accountNumber);
    await save();
  });

  it('concurrent same-key creates only one intent', async () => {
    const c = await freshCustomer(db);
    const key = randomUUID();
    const results = await Promise.all([topUp(c.id, key), topUp(c.id, key)]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(results[0].body.id).toBe(results[1].body.id);
    expect(await db.qrTransfer.count({ where: { customerId: c.id } })).toBe(1);
  });

  it('parallel confirmations credit wallet once, write one ledger/audit entry, and remove QR after paid', async () => {
    const c = await freshCustomer(db);
    const t = await topUp(c.id).expect(201);
    const ref = randomUUID();
    const results = await Promise.all([
      confirm(t.body.id, ref),
      confirm(t.body.id, ref, admin),
      confirm(t.body.id, ref),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(results[0].body).toMatchObject({
      status: 'CONFIRMED',
      canPay: false,
      qrDataUrl: null,
      bankReference: ref.toUpperCase(),
    });
    expect(await balance(c.id)).toBe(50_000);
    expect(
      await db.walletTransaction.count({ where: { walletId: c.wallet!.id, paymentMethod: 'BANK_QR' } }),
    ).toBe(1);
    expect(await db.auditLog.count({ where: { action: 'TOP_UP_CONFIRMED', entityId: c.wallet!.id } })).toBe(
      1,
    );
    await confirm(t.body.id, randomUUID()).expect(409);
  });

  it('same bank transfer cannot credit two customers; losing transaction rolls back balance and audit', async () => {
    const c1 = await freshCustomer(db);
    const c2 = await freshCustomer(db);
    const t1 = await topUp(c1.id);
    const t2 = await topUp(c2.id);
    const ref = randomUUID();
    const results = await Promise.all([confirm(t1.body.id, ref), confirm(t2.body.id, ref)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect((await balance(c1.id)) + (await balance(c2.id))).toBe(50_000);
    const losing = results[0].status === 409 ? c1 : c2;
    expect(await db.walletTransaction.count({ where: { walletId: losing.wallet!.id } })).toBe(0);
    expect(
      await db.auditLog.count({ where: { action: 'TOP_UP_CONFIRMED', entityId: losing.wallet!.id } }),
    ).toBe(0);
  });

  it('validates amount/confirmation, requires idempotency and denies customer, service and anonymous access', async () => {
    const c = await freshCustomer(db);
    await topUp(c.id, randomUUID(), 999).expect(422);
    await topUp(c.id, randomUUID(), 1.5).expect(422);
    await withSession(http().post(`/api/v1/qr-payments/top-ups/${c.id}`), staff)
      .send({ amountVnd: 50_000 })
      .expect(400);
    await http().get('/api/v1/qr-payments').expect(401);
    await withSession(http().get('/api/v1/qr-payments'), member).expect(403);
    await post(`/top-ups/${c.id}`, { amountVnd: 50_000 }, member).expect(403);
    const t = await topUp(c.id);
    await confirm(t.body.id, randomUUID(), member).expect(403);
    await withSession(http().get(`/api/v1/qr-payments/${t.body.id}`), member).expect(403);
    await post(`/${t.body.id}/cancel`, {}, member).expect(403);
    await post(`/${t.body.id}/confirm`, { transferReceivedConfirmed: false, bankReference: 'ABC123' }).expect(
      422,
    );
    await post(`/${t.body.id}/confirm`, { transferReceivedConfirmed: true }).expect(422);
    await post(`/${t.body.id}/confirm`, {
      transferReceivedConfirmed: true,
      bankReference: 'ABC123',
      amountVnd: 1,
    }).expect(422);
    await http()
      .post(`/api/v1/qr-payments/${t.body.id}/confirm`)
      .set('Cookie', staff.cookies)
      .set('Idempotency-Key', randomUUID())
      .send({ transferReceivedConfirmed: true, bankReference: 'ABC123' })
      .expect(403);
    await http()
      .get(`/api/v1/qr-payments/${t.body.id}`)
      .set('Authorization', `Bearer ${TEST_SEED.SEED_WORKER_TOKEN}`)
      .expect(403);
    expect(await balance(c.id)).toBe(0);
  });

  it('failure after ledger causes complete rollback; retry is safe', async () => {
    const c = await freshCustomer(db);
    const t = await topUp(c.id);
    const ledger = app.get(LedgerService);
    const real = ledger.apply.bind(ledger);
    const spy = jest.spyOn(ledger, 'apply').mockImplementationOnce(async (tx, entry) => {
      await real(tx, entry);
      throw new Error('Injected QR failure');
    });
    try {
      await confirm(t.body.id).expect(500);
    } finally {
      spy.mockRestore();
    }
    expect(await balance(c.id)).toBe(0);
    expect(await db.walletTransaction.count({ where: { walletId: c.wallet!.id } })).toBe(0);
    expect((await db.qrTransfer.findUniqueOrThrow({ where: { id: t.body.id } })).status).toBe('PENDING');
    await confirm(t.body.id).expect(200);
    expect(await balance(c.id)).toBe(50_000);
  });

  it('confirmation key is bound to the request and cannot confirm a different transfer', async () => {
    const c = await freshCustomer(db);
    const a = await topUp(c.id);
    const b = await topUp(c.id);
    const key = randomUUID();
    const ref = randomUUID();
    const body = { transferReceivedConfirmed: true, bankReference: ref };
    await post(`/${a.body.id}/confirm`, body, staff, key).expect(200);
    await post(`/${a.body.id}/confirm`, body, staff, key).expect(200);
    await post(`/${b.body.id}/confirm`, { ...body, bankReference: randomUUID() }, staff, key).expect(422);
    expect(await balance(c.id)).toBe(50_000);
  });

  it('cancel persists and prevents confirmation; confirmed intent cannot be cancelled', async () => {
    const c = await freshCustomer(db);
    const t = await topUp(c.id);
    const cancelled = await post(`/${t.body.id}/cancel`).expect(200);
    expect(cancelled.body).toMatchObject({ status: 'CANCELLED', qrDataUrl: null, canPay: false });
    await post(`/${t.body.id}/cancel`).expect(200);
    await confirm(t.body.id).expect(409);
    expect(await balance(c.id)).toBe(0);
    const t2 = await topUp(c.id);
    await confirm(t2.body.id).expect(200);
    await post(`/${t2.body.id}/cancel`).expect(409);
    const list = await withSession(
      http().get('/api/v1/qr-payments?status=CANCELLED&limit=1&page=1'),
      staff,
    ).expect(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0]).not.toHaveProperty('qrDataUrl');
  });

  it('invoice QR uses amount from server and one pending intent even for different keys; confirmation updates payment/session', async () => {
    const p = await pendingInvoice();
    const results = await Promise.all([post(`/payments/${p.id}`), post(`/payments/${p.id}`)]);
    expect(results.map((r) => r.status)).toEqual([201, 201]);
    expect(results[0].body.id).toBe(results[1].body.id);
    expect(results[0].body).toMatchObject({ kind: 'SESSION', amountVnd: 15_000, canPay: true });
    await confirm(results[0].body.id).expect(200);
    expect(await db.payment.findUniqueOrThrow({ where: { id: p.id } })).toMatchObject({
      method: 'BANK_QR',
      status: 'CONFIRMED',
    });
    expect(await db.gamingSession.findUniqueOrThrow({ where: { id: p.sessionId! } })).toMatchObject({
      paymentStatus: 'CONFIRMED',
    });
    await post(`/payments/${p.id}`).expect(409);
  });

  it('racing CASH vs QR settles invoice once and never overwrites the winning method', async () => {
    const p = await pendingInvoice();
    const t = await post(`/payments/${p.id}`);
    const [cash, qr] = await Promise.all([
      withSession(http().post(`/api/v1/payments/${p.id}/confirm`), staff)
        .set('Idempotency-Key', randomUUID())
        .send({ method: 'CASH', cashReceivedConfirmed: true }),
      confirm(t.body.id),
    ]);
    expect(cash.status).toBe(200);
    expect([200, 409]).toContain(qr.status);
    const payment = await db.payment.findUniqueOrThrow({ where: { id: p.id } });
    expect(payment.status).toBe('CONFIRMED');
    expect(payment.method).toBe(qr.status === 200 ? 'BANK_QR' : 'CASH');
    expect(await db.auditLog.count({ where: { action: 'PAYMENT_CONFIRMED', entityId: p.id } })).toBe(1);
    const state = await withSession(http().get(`/api/v1/qr-payments/${t.body.id}`), staff).expect(200);
    expect(state.body.canPay).toBe(false);
    expect(state.body.qrDataUrl).toBeNull();
  });

  it('offline generator matches the published VietQR payload and CRC fixture', async () => {
    const qr = await generateQR({
      acqId: '970415',
      accountNo: '113366668888',
      accountName: 'QUY VAC XIN PHONG CHONG COVID',
      amount: 79000,
      addInfo: 'Ung Ho Quy Vac Xin',
    });
    expect(qr.data?.qrCode).toBe(
      '00020101021238560010A0000007270126000697041501121133666688880208QRIBFTTA53037045405790005802VN62220818Ung Ho Quy Vac Xin63043ACF',
    );
  });
});
