import { config } from 'dotenv';
import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';

// Nạp .env gốc rồi trỏ DATABASE_URL sang DB test, vào schema riêng của lần chạy này.
// Không bao giờ chạy e2e trên DB dev.
config({ path: resolve(__dirname, '../../../../.env') });
process.env.NODE_ENV = 'test';
// Rate limit đăng nhập nới rộng cho test chung; test riêng của rate limit tự đặt lại.
process.env.LOGIN_RATE_LIMIT_PER_MINUTE = process.env.E2E_LOGIN_RATE_LIMIT ?? '1000';
if (!process.env.TEST_DATABASE_URL) throw new Error('TEST_DATABASE_URL is required for e2e tests');

export const SCHEMA_FILE = resolve(__dirname, '../../../../tmp/e2e-schema.txt');

export function testDatabaseUrl(schema: string): string {
  const url = new URL(process.env.TEST_DATABASE_URL as string);
  if (!url.pathname.endsWith('/cyberguard_test')) throw new Error('TEST_DATABASE_URL must point to cyberguard_test');
  url.searchParams.set('schema', schema);
  return url.toString();
}

if (existsSync(SCHEMA_FILE)) {
  process.env.DATABASE_URL = testDatabaseUrl(readFileSync(SCHEMA_FILE, 'utf8').trim());
}
