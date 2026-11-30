import { PrismaClient } from '@prisma/client';
import { hash } from 'argon2';
import { permissions as contracts } from '@cyberguard/shared-contracts';
import { seedMenu } from './menu-seed';

export interface SeedEnv {
  NODE_ENV?: string;
  SEED_ADMIN_PASSWORD?: string;
  SEED_STAFF_PASSWORD?: string;
  SEED_CUSTOMER_PASSWORD?: string;
  SEED_VISION_TOKEN?: string;
  SEED_WORKER_TOKEN?: string;
  SEED_ANALYTICS_TOKEN?: string;
  SEED_SEATSYNC_TOKEN?: string;
}

import { ARGON2_OPTIONS, sha256 } from '../src/common/crypto';

export { sha256 };

function required(env: SeedEnv, key: keyof SeedEnv): string {
  const v = env[key];
  if (!v) throw new Error(`Seed: thiếu biến môi trường ${key}`);
  return v;
}

const ROLE_NAMES: Record<string, string> = { ADMIN: 'Quản trị viên', STAFF: 'Nhân viên', CUSTOMER: 'Khách hàng' };

/** Seed idempotent cho dữ liệu nền (Phase 1). */
export async function runSeed(prisma: PrismaClient, env: SeedEnv): Promise<void> {
  if (env.NODE_ENV === 'production') throw new Error('Seed bị từ chối khi NODE_ENV=production');
  const adminPw = required(env, 'SEED_ADMIN_PASSWORD');
  const staffPw = required(env, 'SEED_STAFF_PASSWORD');

  const allCodes = Object.keys(contracts.permissions);
  for (const code of allCodes) {
    await prisma.permission.upsert({
      where: { code },
      update: { description: contracts.permissions[code] },
      create: { code, description: contracts.permissions[code] },
    });
  }
  const perms = await prisma.permission.findMany();
  const idOf = new Map(perms.map((p) => [p.code, p.id]));

  for (const [code, granted] of Object.entries(contracts.roles)) {
    const role = await prisma.role.upsert({
      where: { code },
      update: { name: ROLE_NAMES[code] ?? code },
      create: { code, name: ROLE_NAMES[code] ?? code },
    });
    const codes = granted === '*' ? allCodes : granted;
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: codes.map((c) => ({ roleId: role.id, permissionId: idOf.get(c) as string })),
    });
  }

  const roleId = async (code: string) => (await prisma.role.findUniqueOrThrow({ where: { code } })).id;
  const users: [string, string, string][] = [
    ['admin', adminPw, 'ADMIN'],
    ['staff1', staffPw, 'STAFF'],
    ['staff2', staffPw, 'STAFF'],
  ];
  for (const [username, pw, role] of users) {
    const passwordHash = await hash(pw, ARGON2_OPTIONS);
    await prisma.user.upsert({
      where: { username },
      update: { passwordHash, roleId: await roleId(role), status: 'ACTIVE', failedLoginCount: 0, lockedUntil: null },
      create: { username, passwordHash, roleId: await roleId(role) },
    });
  }

  await seedOperations(prisma, env);
  await seedMenu(prisma);

  const tokens: [string, keyof SeedEnv][] = [
    ['vision', 'SEED_VISION_TOKEN'],
    ['seat-sync', 'SEED_SEATSYNC_TOKEN'],
    ['worker', 'SEED_WORKER_TOKEN'],
    ['analytics', 'SEED_ANALYTICS_TOKEN'],
  ];
  for (const [name, key] of tokens) {
    const raw = env[key];
    if (!raw) continue; // token dịch vụ là tùy chọn khi seed
    const scopes = contracts.services[name];
    await prisma.serviceToken.upsert({
      where: { name },
      update: { tokenHash: sha256(raw), scopes, revokedAt: null },
      create: { name, tokenHash: sha256(raw), scopes },
    });
  }
}

const pad = (n: number) => String(n).padStart(2, '0');
export const PRICING_EPOCH = new Date('2026-01-01T00:00:00Z');

/** Phòng máy demo: STD PC-01→20 (10.000đ/giờ), VIP PC-21→24 (15.000đ/giờ), ghế S-01→24, 20 khách demo. */
async function seedOperations(prisma: PrismaClient, env: SeedEnv): Promise<void> {
  const zones = [
    { code: 'STD', name: 'Gaming thường', from: 1, to: 20, price: 10_000 },
    { code: 'VIP', name: 'VIP', from: 21, to: 24, price: 15_000 },
  ];
  for (const z of zones) {
    const zone = await prisma.zone.upsert({ where: { code: z.code }, update: {}, create: { code: z.code, name: z.name } });
    for (let i = z.from; i <= z.to; i++) {
      const station = await prisma.station.upsert({
        where: { code: `PC-${pad(i)}` },
        update: {},
        create: { code: `PC-${pad(i)}`, name: `Máy ${pad(i)}`, zoneId: zone.id, position: i },
      });
      await prisma.seat.upsert({
        where: { code: `S-${pad(i)}` },
        update: {},
        create: { code: `S-${pad(i)}`, zoneId: zone.id, stationId: station.id },
      });
    }
    if ((await prisma.pricingRule.count({ where: { zoneId: zone.id } })) === 0) {
      await prisma.pricingRule.create({
        data: { zoneId: zone.id, pricePerHourVnd: z.price, startsAt: PRICING_EPOCH, createdBy: 'seed' },
      });
    }
  }

  const customers: string[] = [];
  for (let i = 1; i <= 20; i++) {
    const displayName = `Khách demo ${pad(i)}`;
    const existing = await prisma.customer.findFirst({ where: { displayName, isSimulated: true } });
    const c =
      existing ??
      (await prisma.customer.create({ data: { displayName, isSimulated: true, wallet: { create: {} } } }));
    customers.push(c.id);
  }

  const customerPw = env.SEED_CUSTOMER_PASSWORD;
  if (!customerPw) return; // tài khoản cổng khách là tùy chọn
  const role = await prisma.role.findUniqueOrThrow({ where: { code: 'CUSTOMER' } });
  for (const [i, username] of ['customer01', 'customer02'].entries()) {
    const passwordHash = await hash(customerPw, ARGON2_OPTIONS);
    const u = await prisma.user.upsert({
      where: { username },
      update: { passwordHash, roleId: role.id, status: 'ACTIVE', failedLoginCount: 0, lockedUntil: null },
      create: { username, passwordHash, roleId: role.id },
    });
    await prisma.customer.update({ where: { id: customers[i] }, data: { userId: u.id } });
  }
}
