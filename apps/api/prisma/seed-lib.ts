import { PrismaClient } from '@prisma/client';
import { hash } from 'argon2';
import { createHash } from 'crypto';
import { permissions as contracts } from '@cyberguard/shared-contracts';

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

/** Tham số argon2id dùng chung cho seed và PasswordService. */
export const ARGON2_OPTIONS = { type: 2 as const, memoryCost: 19456, timeCost: 2, parallelism: 1 };

export const sha256 = (s: string): string => createHash('sha256').update(s).digest('hex');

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
