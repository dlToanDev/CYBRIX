import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { sha256 } from '../src/common/crypto';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { TEST_SEED } from './helpers/seed';

describe('Customer self-service wallet top-ups', () => {
  let app: INestApplication;
  let db: PrismaService;
  let admin: Session;
  let staff: Session;
  let counter = 0;
  const password = 'Self_Topup_Strong!2026';
  const http = () => request(app.getHttpServer());
  const get = (path: string, actor: Session) => withSession(http().get(`/api/v1/me/top-ups${path}`), actor);
  const create = (actor: Session, amountVnd = 50_000, key = randomUUID()) =>
    withSession(http().post('/api/v1/me/top-ups'), actor).set('Idempotency-Key', key).send({ amountVnd });
  async function settings(enabled = true) {
    const current = await withSession(http().get('/api/v1/qr-payments/settings'), admin).expect(200);
    await withSession(http().put('/api/v1/qr-payments/settings'), admin)
      .send({
        enabled,
        bankBin: '970436',
        accountNumber: '0012345678901',
        accountName: 'NGUYEN VAN TEST',
        version: current.body.version,
      })
      .expect(200);
  }
  async function member() {
    const username = `selfqr_${Date.now()}_${++counter}`;
    const result = await withSession(http().post('/api/v1/customers'), staff)
      .send({
        displayName: `Khách tự nạp ${counter}`,
        citizenId: `${Date.now()}${counter}`.slice(-12),
        account: { username, password },
      })
      .expect(201);
    const actor = await loginAs(app, username, password);
    return { actor, customerId: result.body.id as string };
  }
  const balance = async (customerId: string) =>
    Number((await db.walletAccount.findUniqueOrThrow({ where: { customerId } })).balanceVnd);
  const confirm = (id: string, bankReference = randomUUID()) =>
    withSession(http().post(`/api/v1/qr-payments/${id}/confirm`), staff)
      .set('Idempotency-Key', randomUUID())
      .send({ bankReference, transferReceivedConfirmed: true });

  beforeAll(async () => {
    app = await createTestApp();
    db = app.get(PrismaService);
    await runSeed(db, TEST_SEED);
    admin = await loginAs(app, 'admin', TEST_SEED.SEED_ADMIN_PASSWORD);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
  });
  beforeEach(() => settings());
  afterAll(async () => app?.close());

  it('requires a customer session, CSRF, idempotency and bounded integer amounts; rejects forged identities', async () => {
    const u = await member();
    await http().get('/api/v1/me/top-ups').expect(401);
    await http().post('/api/v1/me/top-ups').send({ amountVnd: 50_000 }).expect(401);
    await get('', staff).expect(403);
    await create(staff).expect(403);
    await get('', admin).expect(403);
    await http()
      .post('/api/v1/me/top-ups')
      .set('Cookie', u.actor.cookies)
      .set('Idempotency-Key', randomUUID())
      .send({ amountVnd: 50_000 })
      .expect(403);
    await withSession(http().post('/api/v1/me/top-ups'), u.actor).send({ amountVnd: 50_000 }).expect(400);
    for (const amount of [0, 999, 10_000_001, 50_000.5, '50000']) {
      await withSession(http().post('/api/v1/me/top-ups'), u.actor)
        .set('Idempotency-Key', randomUUID())
        .send({ amountVnd: amount })
        .expect(422);
    }
    await withSession(http().post('/api/v1/me/top-ups'), u.actor)
      .set('Idempotency-Key', randomUUID())
      .send({ amountVnd: 50_000, customerId: randomUUID() })
      .expect(422);
    const token = randomUUID();
    await db.serviceToken.create({
      data: { name: `self-topup-${randomUUID()}`, tokenHash: sha256(token), scopes: ['health:read'] },
    });
    await http().get('/api/v1/me/top-ups').set('Authorization', `Bearer ${token}`).expect(403);
    expect(await balance(u.customerId)).toBe(0);
    expect(await db.qrTransfer.count({ where: { customerId: u.customerId } })).toBe(0);
  });

  it('creates a payable QR for a zero-balance member; creating or reopening never credits the wallet', async () => {
    const u = await member();
    const created = await create(u.actor).expect(201);
    expect(created.body).toMatchObject({
      customerId: u.customerId,
      amountVnd: 50_000,
      kind: 'TOP_UP',
      status: 'PENDING',
      canPay: true,
      accountNumber: '0012345678901',
    });
    expect(created.body.qrDataUrl).toMatch(/^data:image\/png;base64,/);
    expect(created.body.qrPayload).toContain(created.body.reference);
    const reopened = await get(`/${created.body.id}`, u.actor).expect(200);
    expect(reopened.body.reference).toBe(created.body.reference);
    expect(reopened.headers['cache-control']).toBe('no-store');
    const list = await get('', u.actor).expect(200);
    expect(list.body.items.map((t: { id: string }) => t.id)).toEqual([created.body.id]);
    expect(list.body.items[0].qrDataUrl).toBeUndefined();
    expect(await balance(u.customerId)).toBe(0);
    expect(await db.walletTransaction.count({ where: { wallet: { customerId: u.customerId } } })).toBe(0);
    await withSession(http().post(`/api/v1/qr-payments/${created.body.id}/confirm`), u.actor)
      .set('Idempotency-Key', randomUUID())
      .send({ bankReference: 'FT-SELF-CLAIM', transferReceivedConfirmed: true })
      .expect(403);
    await withSession(http().post(`/api/v1/qr-payments/${created.body.id}/cancel`), u.actor)
      .send({})
      .expect(403);
    expect(await balance(u.customerId)).toBe(0);
  });

  it('isolates history, QR details, bank confirmation and idempotency keys between customers', async () => {
    const a = await member();
    const b = await member();
    const key = randomUUID();
    const first = await create(a.actor, 50_000, key).expect(201);
    const second = await create(b.actor, 50_000, key).expect(201);
    expect(second.body.id).not.toBe(first.body.id);
    expect(second.body.customerId).toBe(b.customerId);
    await get(`/${first.body.id}`, b.actor).expect(404);
    await withSession(http().get(`/api/v1/qr-payments/${first.body.id}`), b.actor).expect(403);
    const history = await get('', b.actor).expect(200);
    expect(history.body.items.map((t: { id: string }) => t.id)).toEqual([second.body.id]);
    await get(`?customerId=${a.customerId}`, b.actor).expect(422);
    expect(await balance(a.customerId)).toBe(0);
    expect(await balance(b.customerId)).toBe(0);
  });

  it('replays safely and reuses one pending intent across tabs with different keys', async () => {
    const u = await member();
    const key = randomUUID();
    const first = await create(u.actor, 50_000, key).expect(201);
    const replay = await create(u.actor, 50_000, key).expect(201);
    expect(replay.body.id).toBe(first.body.id);
    expect(replay.headers['idempotent-replayed']).toBe('true');
    await create(u.actor, 100_000, key).expect(422);
    const results = await Promise.all([create(u.actor), create(u.actor), create(u.actor)]);
    expect(results.every((r) => r.status === 201)).toBe(true);
    expect(results.every((r) => r.body.id === first.body.id)).toBe(true);
    expect(await db.qrTransfer.count({ where: { customerId: u.customerId } })).toBe(1);
    expect(
      await db.auditLog.count({ where: { action: 'QR_TRANSFER_CREATED', entityId: first.body.id } }),
    ).toBe(1);
  });

  it('credits only after staff approval, once; a subsequent deposit of the same amount creates a new intent', async () => {
    const u = await member();
    const item = (await create(u.actor).expect(201)).body;
    const bankReference = `FT-${randomUUID()}`;
    const approved = await Promise.all([confirm(item.id, bankReference), confirm(item.id, bankReference)]);
    expect(approved.map((r) => r.status)).toEqual([200, 200]);
    expect(await balance(u.customerId)).toBe(50_000);
    expect(
      await db.walletTransaction.count({ where: { wallet: { customerId: u.customerId }, type: 'TOP_UP' } }),
    ).toBe(1);
    expect((await get(`/${item.id}`, u.actor)).body).toMatchObject({
      status: 'CONFIRMED',
      canPay: false,
      qrDataUrl: null,
    });
    expect((await withSession(http().get('/api/v1/me'), u.actor)).body.walletBalanceVnd).toBe(50_000);
    const next = await create(u.actor).expect(201);
    expect(next.body.id).not.toBe(item.id);
    expect(next.body.status).toBe('PENDING');
    expect(await balance(u.customerId)).toBe(50_000);
  });

  it('does not expose session payments through member top-up routes and paginates only the owner', async () => {
    const u = await member();
    const payment = await db.payment.create({
      data: { customerId: u.customerId, method: 'DEFERRED', amountVnd: 15_000n, status: 'PENDING' },
    });
    const invoice = await withSession(http().post(`/api/v1/qr-payments/payments/${payment.id}`), staff)
      .set('Idempotency-Key', randomUUID())
      .send({})
      .expect(201);
    await get(`/${invoice.body.id}`, u.actor).expect(404);
    for (const amount of [20_000, 50_000, 100_000]) await create(u.actor, amount).expect(201);
    const one = await get('?page=1&limit=1&status=PENDING', u.actor).expect(200);
    const two = await get('?page=2&limit=1&status=PENDING', u.actor).expect(200);
    expect(one.body.total).toBe(3);
    expect(one.body.items).toHaveLength(1);
    expect(two.body.items[0].id).not.toBe(one.body.items[0].id);
    expect(one.body.items[0].kind).toBe('TOP_UP');
    await get('?status=INVALID', u.actor).expect(422);
  });

  it('does not create requests when QR is disabled and rejects locked customer sessions', async () => {
    const u = await member();
    await settings(false);
    const result = await create(u.actor).expect(409);
    expect(result.body.error.code).toBe('QR_NOT_CONFIGURED');
    expect(await db.qrTransfer.count({ where: { customerId: u.customerId } })).toBe(0);
    await withSession(http().post(`/api/v1/customers/${u.customerId}/account/lock`), staff)
      .send({})
      .expect(200);
    await create(u.actor).expect(401);
    expect(await balance(u.customerId)).toBe(0);
  });
});
