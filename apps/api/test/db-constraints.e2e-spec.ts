import { PrismaClient } from '@prisma/client';
import { spawnSync } from 'child_process';
import { resolve } from 'path';
import { permissions as contracts } from '@cyberguard/shared-contracts';
import { runSeed, SeedEnv } from '../prisma/seed-lib';
import { testPrisma } from './helpers/prisma';

const seedEnv: SeedEnv = {
  NODE_ENV: 'test',
  SEED_ADMIN_PASSWORD: 'Admin-pass-123',
  SEED_STAFF_PASSWORD: 'Staff-pass-123',
  SEED_CUSTOMER_PASSWORD: 'Customer-pass-123',
  SEED_VISION_TOKEN: 'cgs_vision_test_token',
  SEED_WORKER_TOKEN: 'cgs_worker_test_token',
  SEED_ANALYTICS_TOKEN: 'cgs_analytics_test_token',
  SEED_SEATSYNC_TOKEN: 'cgs_seatsync_test_token',
};

describe('DB constraints & seed (e2e)', () => {
  let prisma: PrismaClient;
  beforeAll(async () => {
    prisma = testPrisma();
    await runSeed(prisma, seedEnv);
  });
  afterAll(async () => prisma.$disconnect());

  it('UPDATE audit_logs bị DB từ chối', async () => {
    await prisma.auditLog.create({
      data: { actorId: 'system', action: 'TEST', entityType: 'test', entityId: '1', occurredAt: new Date() },
    });
    await expect(prisma.$executeRaw`UPDATE audit_logs SET action = 'x'`).rejects.toThrow(/append-only/);
  });

  it('DELETE system_events bị DB từ chối', async () => {
    await prisma.systemEvent.create({
      data: { eventId: 'evt_test_delete', eventType: 'AUTH_LOGOUT', severity: 'INFO', source: 'API', actorType: 'SYSTEM', occurredAt: new Date(), metadata: {} },
    });
    await expect(prisma.$executeRaw`DELETE FROM system_events`).rejects.toThrow(/append-only/);
  });

  it('seed tạo đủ permission của ADMIN = toàn bộ permissions.json', async () => {
    const admin = await prisma.role.findUniqueOrThrow({
      where: { code: 'ADMIN' },
      include: { permissions: { include: { permission: true } } },
    });
    const codes = admin.permissions.map((rp) => rp.permission.code).sort();
    expect(codes).toEqual(Object.keys(contracts.permissions).sort());
  });

  it('seed gán đúng permission STAFF theo permissions.json và không có pricing.manage', async () => {
    const staff = await prisma.role.findUniqueOrThrow({
      where: { code: 'STAFF' },
      include: { permissions: { include: { permission: true } } },
    });
    const codes = staff.permissions.map((rp) => rp.permission.code).sort();
    expect(codes).toEqual([...(contracts.roles.STAFF as string[])].sort());
    expect(codes).not.toContain('pricing.manage');
  });

  it('seed chạy lại lần 2 không tạo trùng (idempotent)', async () => {
    await runSeed(prisma, seedEnv);
    expect(await prisma.user.count({ where: { username: 'admin' } })).toBe(1);
    expect(await prisma.serviceToken.count({ where: { name: 'vision' } })).toBe(1);
  });

  it('password_hash là argon2id, không lưu mật khẩu thô', async () => {
    const users = await prisma.user.findMany();
    expect(users.length).toBeGreaterThanOrEqual(3);
    for (const u of users) {
      expect(u.passwordHash.startsWith('$argon2id$')).toBe(true);
      expect(u.passwordHash).not.toContain('pass-123');
    }
  });

  it('service token chỉ lưu sha256, có scope theo permissions.json', async () => {
    const vision = await prisma.serviceToken.findUniqueOrThrow({ where: { name: 'vision' } });
    expect(vision.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(vision.tokenHash).not.toContain('cgs_');
    expect(vision.scopes).toEqual(['seat:observe']);
  });

  it('seed báo lỗi rõ khi thiếu SEED_ADMIN_PASSWORD', async () => {
    await expect(runSeed(prisma, { ...seedEnv, SEED_ADMIN_PASSWORD: '' })).rejects.toThrow(/SEED_ADMIN_PASSWORD/);
  });

  it('seed từ chối khi NODE_ENV=production (exit code 1)', () => {
    const r = spawnSync('npx', ['ts-node', '--transpile-only', 'prisma/seed.ts'], {
      cwd: resolve(__dirname, '..'),
      env: { ...process.env, ...seedEnv, NODE_ENV: 'production' },
      encoding: 'utf8',
    });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/production/);
  });
});
