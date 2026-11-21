import { PrismaClient } from '@prisma/client';
import { runSeed } from '../prisma/seed-lib';
import { freeAllStations, freshCustomer } from './helpers/ops';
import { testPrisma } from './helpers/prisma';
import { TEST_SEED } from './helpers/seed';

describe('Operations schema & seed (e2e)', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = testPrisma();
    await runSeed(prisma, TEST_SEED);
  });
  beforeEach(async () => freeAllStations(prisma));
  afterAll(async () => prisma.$disconnect());

  const station = (code: string) => prisma.station.findUniqueOrThrow({ where: { code }, include: { zone: true } });
  const rule = (zoneId: string) => prisma.pricingRule.findFirstOrThrow({ where: { zoneId, endsAt: null } });
  async function openSession(code: string, status: 'ACTIVE' | 'PAUSED' | 'ENDED' = 'ACTIVE') {
    const s = await station(code);
    const r = await rule(s.zoneId);
    return prisma.gamingSession.create({
      data: {
        stationId: s.id, status, startedAt: new Date(), endedAt: status === 'ENDED' ? new Date() : null,
        priceSnapshotVnd: r.pricePerHourVnd, pricingRuleId: r.id, openedBy: 'test',
      },
    });
  }

  it('seed: 2 zone, 24 máy (STD PC-01→20, VIP PC-21→24), 24 ghế gán 1-1', async () => {
    const zones = await prisma.zone.findMany({ where: { code: { in: ['STD', 'VIP'] } }, include: { stations: true } });
    const seeded = /^PC-(0[1-9]|1\d|2[0-4])$/; // suite khác có thể tạo thêm máy
    const byCode = Object.fromEntries(zones.map((z) => [z.code, z.stations.map((s) => s.code).filter((c) => seeded.test(c)).sort()]));
    expect(byCode.STD).toHaveLength(20);
    expect(byCode.STD[0]).toBe('PC-01');
    expect(byCode.VIP).toEqual(['PC-21', 'PC-22', 'PC-23', 'PC-24']);
    const seats = await prisma.seat.findMany({ where: { code: { startsWith: 'S-' } }, include: { station: true } });
    expect(seats).toHaveLength(24);
    expect(seats.find((s) => s.code === 'S-08')?.station?.code).toBe('PC-08');
  });

  it('seed: giá STD 10.000, VIP 15.000 từ 2026-01-01', async () => {
    const std = await rule((await station('PC-01')).zoneId);
    const vip = await rule((await station('PC-21')).zoneId);
    expect(std.pricePerHourVnd).toBe(10_000);
    expect(vip.pricePerHourVnd).toBe(15_000);
    expect(std.startsAt.toISOString()).toBe('2026-01-01T00:00:00.000Z');
  });

  it('seed: 20 khách demo is_simulated, ví 0; customer01/02 gắn khách 01/02', async () => {
    const demo = await prisma.customer.findMany({ where: { displayName: { startsWith: 'Khách demo ' } }, include: { wallet: true } });
    expect(demo).toHaveLength(20);
    expect(demo.every((c) => c.isSimulated && c.wallet !== null)).toBe(true);
    const c1 = await prisma.user.findUniqueOrThrow({ where: { username: 'customer01' }, include: { customer: true, role: true } });
    expect(c1.role.code).toBe('CUSTOMER');
    expect(c1.customer?.displayName).toBe('Khách demo 01');
  });

  it('seed chạy lại không tạo trùng', async () => {
    await runSeed(prisma, TEST_SEED);
    const codes = Array.from({ length: 24 }, (_, i) => `PC-${String(i + 1).padStart(2, '0')}`);
    expect(await prisma.station.count({ where: { code: { in: codes } } })).toBe(24);
    expect(await prisma.customer.count({ where: { displayName: { startsWith: 'Khách demo ' } } })).toBe(20);
    expect(await prisma.pricingRule.count({ where: { zone: { code: 'STD' } } })).toBe(1);
  });

  it('2 phiên ACTIVE cùng máy → unique violation', async () => {
    await openSession('PC-05');
    await expect(openSession('PC-05')).rejects.toThrow(/Unique constraint|uq_open_session_per_station/);
  });

  it('ACTIVE + PAUSED cùng máy → cũng bị chặn', async () => {
    await openSession('PC-06', 'PAUSED');
    await expect(openSession('PC-06')).rejects.toThrow(/Unique constraint|uq_open_session_per_station/);
  });

  it('ACTIVE + ENDED cùng máy → OK', async () => {
    await openSession('PC-07', 'ENDED');
    await expect(openSession('PC-07')).resolves.toBeTruthy();
  });

  it('balance_vnd = -1 → CHECK lỗi', async () => {
    const c = await freshCustomer(prisma);
    await expect(prisma.$executeRaw`UPDATE wallet_accounts SET balance_vnd = -1 WHERE id = ${c.wallet!.id}::uuid`).rejects.toThrow(
      /wallet_accounts_balance_nonnegative|check constraint/i,
    );
  });

  it('pricing chồng thời gian cùng zone → exclusion lỗi; khác zone → OK', async () => {
    const std = (await station('PC-01')).zoneId;
    const vip = (await station('PC-21')).zoneId;
    await expect(
      prisma.pricingRule.create({ data: { zoneId: std, pricePerHourVnd: 9_000, startsAt: new Date('2026-06-01T00:00:00Z'), createdBy: 'test' } }),
    ).rejects.toThrow(/pricing_rules_no_overlap|exclusion|conflicting key/i);
    const z = await prisma.zone.create({ data: { code: `OVL${Date.now() % 100000}`, name: 'Zone overlap test' } });
    await expect(
      prisma.pricingRule.create({ data: { zoneId: z.id, pricePerHourVnd: 9_000, startsAt: new Date('2026-06-01T00:00:00Z'), createdBy: 'test' } }),
    ).resolves.toBeTruthy();
    expect(vip).not.toBe(z.id);
  });

  it('giá ≤ 0 hoặc > 1.000.000 → CHECK lỗi', async () => {
    const z = await prisma.zone.create({ data: { code: `PRC${Date.now() % 100000}`, name: 'Zone price check' } });
    await expect(
      prisma.pricingRule.create({ data: { zoneId: z.id, pricePerHourVnd: 0, startsAt: new Date(), createdBy: 'test' } }),
    ).rejects.toThrow(/check constraint/i);
    await expect(
      prisma.pricingRule.create({ data: { zoneId: z.id, pricePerHourVnd: 1_000_001, startsAt: new Date(), createdBy: 'test' } }),
    ).rejects.toThrow(/check constraint/i);
  });

  it('wallet_transactions append-only: UPDATE/DELETE bị chặn', async () => {
    const c = await freshCustomer(prisma);
    await prisma.walletTransaction.create({
      data: {
        walletId: c.wallet!.id, type: 'ADJUSTMENT', amountVnd: 1n, balanceAfterVnd: 1n,
        referenceType: 'test', referenceId: 't', idempotencyKey: `k-${Date.now()}`, actorId: 'test',
      },
    });
    await expect(prisma.$executeRaw`UPDATE wallet_transactions SET amount_vnd = 2`).rejects.toThrow(/append-only/);
    await expect(prisma.$executeRaw`DELETE FROM wallet_transactions`).rejects.toThrow(/append-only/);
  });

  it('wallet_transactions.amount_vnd = 0 → CHECK lỗi', async () => {
    const c = await freshCustomer(prisma);
    await expect(
      prisma.walletTransaction.create({
        data: {
          walletId: c.wallet!.id, type: 'ADJUSTMENT', amountVnd: 0n, balanceAfterVnd: 0n,
          referenceType: 'test', referenceId: 't', idempotencyKey: `z-${Date.now()}`, actorId: 'test',
        },
      }),
    ).rejects.toThrow(/check constraint/i);
  });

  it('idempotency_records khóa chính (scope, key)', async () => {
    const data = { scope: 'test', key: `dup-${Date.now()}`, requestHash: 'a'.repeat(64), responseStatus: 201, responseBody: {} };
    await prisma.idempotencyRecord.create({ data });
    await expect(prisma.idempotencyRecord.create({ data })).rejects.toThrow(/Unique constraint/);
    await expect(prisma.idempotencyRecord.create({ data: { ...data, scope: 'other' } })).resolves.toBeTruthy();
  });
});
