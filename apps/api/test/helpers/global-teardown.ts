import { PrismaClient } from '@prisma/client';
import { readFileSync, rmSync } from 'fs';
import { SCHEMA_FILE, testDatabaseUrl } from './env';

/** Dọn đúng schema mà lần chạy này đã tạo. */
export default async function globalTeardown(): Promise<void> {
  if (process.env.KEEP_E2E_SCHEMA === '1') return;
  const schema = readFileSync(SCHEMA_FILE, 'utf8').trim();
  if (!/^e2e_\d+$/.test(schema)) return;
  const prisma = new PrismaClient({ datasources: { db: { url: testDatabaseUrl('public') } } });
  try {
    await prisma.$executeRawUnsafe(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
  } finally {
    await prisma.$disconnect();
    rmSync(SCHEMA_FILE, { force: true });
  }
}
