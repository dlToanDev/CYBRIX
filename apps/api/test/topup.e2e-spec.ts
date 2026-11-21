import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { runSeed } from '../prisma/seed-lib';
import { InsufficientFundsError, LedgerService } from '../src/modules/wallet/ledger.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { createTestApp } from './helpers/app';
import { loginAs, Session, withSession } from './helpers/auth';
import { freshCustomer } from './helpers/ops';
import { TEST_SEED } from './helpers/seed';

describe('Wallet top-up & ledger (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let staff: Session;
  let customer: Session;
  const http = () => request(app.getHttpServer());
  const body = { amountVnd: 50_000, method: 'CASH', cashReceivedConfirmed: true };
  const topUp = (customerId: string, key: string | null, b: object = body) => {
    const r = withSession(http().post(`/api/v1/wallets/${customerId}/top-ups`), staff);
    return (key ? r.set('Idempotency-Key', key) : r).send(b);
  };
  const balance = async (customerId: string) =>
    Number((await prisma.walletAccount.findUniqueOrThrow({ where: { customerId } })).balanceVnd);
  const key = () => `test-${Date.now()}-${Math.random().toString(36).slice(2)}`;

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
    await runSeed(prisma, TEST_SEED);
    staff = await loginAs(app, 'staff1', TEST_SEED.SEED_STAFF_PASSWORD);
    customer = await loginAs(app, 'customer01', TEST_SEED.SEED_CUSTOMER_PASSWORD);
  });
  afterAll(async () => app.close());

  it('UC-C03: nạp 50.000 → 201 {transaction, balanceVnd}, event TOP_UP_CONFIRMED', async () => {
    const c = await freshCustomer(prisma);
    const res = await topUp(c.id, key()).expect(201);
    expect(res.body.balanceVnd).toBe(50_000);
    expect(res.body.transaction).toMatchObject({ type: 'TOP_UP', amountVnd: 50_000, balanceAfterVnd: 50_000, paymentMethod: 'CASH' });
    expect(await prisma.systemEvent.count({ where: { eventType: 'TOP_UP_CONFIRMED', entityId: c.wallet!.id } })).toBe(1);
  });

  it('TC-05 / SEC-08: 2 lần cùng key cùng body → 1 bản ghi, số dư +50.000 một lần, lần 2 replayed', async () => {
    const c = await freshCustomer(prisma);
    const k = key();
    const a = await topUp(c.id, k).expect(201);
    const b = await topUp(c.id, k).expect(201);
    expect(b.headers['idempotent-replayed']).toBe('true');
    expect(a.headers['idempotent-replayed']).toBeUndefined();
    expect(b.body).toEqual(a.body);
    expect(await prisma.walletTransaction.count({ where: { walletId: c.wallet!.id } })).toBe(1);
    expect(await balance(c.id)).toBe(50_000);
  });

  it('2 request song song cùng key (Promise.all) → đúng 1 wallet_transaction, cả hai 201', async () => {
    const c = await freshCustomer(prisma);
    const k = key();
    const rs = await Promise.all([topUp(c.id, k), topUp(c.id, k), topUp(c.id, k)]);
    expect(rs.map((r) => r.status)).toEqual([201, 201, 201]);
    expect(await prisma.walletTransaction.count({ where: { walletId: c.wallet!.id } })).toBe(1);
    expect(await balance(c.id)).toBe(50_000);
  });

  it('cùng key khác amount → 422 IDEMPOTENCY_KEY_REUSED', async () => {
    const c = await freshCustomer(prisma);
    const k = key();
    await topUp(c.id, k).expect(201);
    const res = await topUp(c.id, k, { ...body, amountVnd: 60_000 }).expect(422);
    expect(res.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(await balance(c.id)).toBe(50_000);
  });

  it('cùng key nhưng khách khác → 422 (key gắn với đúng yêu cầu)', async () => {
    const c1 = await freshCustomer(prisma);
    const c2 = await freshCustomer(prisma);
    const k = key();
    await topUp(c1.id, k).expect(201);
    await topUp(c2.id, k).expect(422);
    expect(await balance(c2.id)).toBe(0);
  });

  it('thiếu Idempotency-Key → 400 IDEMPOTENCY_KEY_REQUIRED; key sai định dạng → 400', async () => {
    const c = await freshCustomer(prisma);
    const res = await topUp(c.id, null).expect(400);
    expect(res.body.error.code).toBe('IDEMPOTENCY_KEY_REQUIRED');
    await topUp(c.id, 'short').expect(400);
  });

  it.each([0, -5, 1.5, 999, 10_000_001, '50000'])('amountVnd %p → 422', async (amountVnd) => {
    const c = await freshCustomer(prisma);
    await topUp(c.id, key(), { ...body, amountVnd }).expect(422);
  });

  it('cashReceivedConfirmed khác true → 422; method lạ → 422', async () => {
    const c = await freshCustomer(prisma);
    await topUp(c.id, key(), { ...body, cashReceivedConfirmed: false }).expect(422);
    await topUp(c.id, key(), { amountVnd: 50_000, method: 'CASH' }).expect(422);
    await topUp(c.id, key(), { ...body, method: 'BANK' }).expect(422);
    expect(await balance(c.id)).toBe(0);
  });

  it('DEMO_TRANSFER được chấp nhận; khách không tồn tại → 404; Customer role → 403', async () => {
    const c = await freshCustomer(prisma);
    const res = await topUp(c.id, key(), { ...body, method: 'DEMO_TRANSFER' }).expect(201);
    expect(res.body.transaction.paymentMethod).toBe('DEMO_TRANSFER');
    await topUp('00000000-0000-4000-8000-000000000000', key()).expect(404);
    await withSession(http().post(`/api/v1/wallets/${c.id}/top-ups`), customer).set('Idempotency-Key', key()).send(body).expect(403);
  });

  it('LedgerService.apply trừ quá số dư → InsufficientFundsError, số dư không đổi, không có giao dịch', async () => {
    const c = await freshCustomer(prisma);
    await topUp(c.id, key(), { ...body, amountVnd: 10_000 }).expect(201);
    const ledger = app.get(LedgerService);
    await expect(
      prisma.$transaction((tx) =>
        ledger.apply(tx, {
          walletId: c.wallet!.id, type: 'SESSION_CHARGE', amountVnd: -10_001,
          referenceType: 'test', referenceId: 'x', idempotencyKey: key(), actorId: 'test',
        }),
      ),
    ).rejects.toBeInstanceOf(InsufficientFundsError);
    expect(await balance(c.id)).toBe(10_000);
    expect(await prisma.walletTransaction.count({ where: { walletId: c.wallet!.id } })).toBe(1);
  });

  it('LedgerService.apply trừ đúng bằng số dư → về 0, balance_after = 0', async () => {
    const c = await freshCustomer(prisma);
    await topUp(c.id, key(), { ...body, amountVnd: 10_000 }).expect(201);
    const tx = await prisma.$transaction((t) =>
      app.get(LedgerService).apply(t, {
        walletId: c.wallet!.id, type: 'SESSION_CHARGE', amountVnd: -10_000,
        referenceType: 'test', referenceId: 'x', idempotencyKey: key(), actorId: 'test',
      }),
    );
    expect(Number(tx.balanceAfterVnd)).toBe(0);
    expect(await balance(c.id)).toBe(0);
  });
});
