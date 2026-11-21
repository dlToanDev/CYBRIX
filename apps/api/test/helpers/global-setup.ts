import { execSync } from 'child_process';
import { mkdirSync, writeFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { SCHEMA_FILE, testDatabaseUrl } from './env';

/**
 * Mỗi lần chạy e2e tạo một schema mới (e2e_<timestamp>) trong DB cyberguard_test
 * và áp toàn bộ migration lên đó. Không xóa dữ liệu có sẵn.
 */
export default async function globalSetup(): Promise<void> {
  const schema = `e2e_${Date.now()}`;
  mkdirSync(dirname(SCHEMA_FILE), { recursive: true });
  writeFileSync(SCHEMA_FILE, schema);
  const url = testDatabaseUrl(schema);
  process.env.DATABASE_URL = url;
  execSync('npx prisma migrate deploy', {
    cwd: resolve(__dirname, '../..'),
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  });
}
