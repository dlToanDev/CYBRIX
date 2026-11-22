#!/usr/bin/env node
/**
 * reset-demo.js — Reset database và môi trường demo CyberGuard
 * RÀNG BUỘC AN TOÀN: Từ chối chạy nếu DATABASE_URL không trỏ vào localhost hoặc 127.0.0.1.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const apiDir = resolve(root, 'apps/api');

const require = createRequire(import.meta.url);
require('dotenv').config({ path: resolve(root, '.env') });

const dbUrl = process.env.DATABASE_URL;
if (!dbUrl) {
  console.error('LỖI: Biến môi trường DATABASE_URL không được thiết lập.');
  process.exit(1);
}

// 1. Kiểm tra ràng buộc an toàn host
try {
  const parsed = new URL(dbUrl);
  const hostname = parsed.hostname.toLowerCase();
  if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
    console.error(`LỖI AN TOÀN: reset-demo bị từ chối. DATABASE_URL (${hostname}) không chứa localhost hoặc 127.0.0.1.`);
    process.exit(1);
  }
} catch (err) {
  if (!dbUrl.includes('localhost') && !dbUrl.includes('127.0.0.1')) {
    console.error('LỖI AN TOÀN: reset-demo bị từ chối vì chuỗi kết nối không chứa localhost hoặc 127.0.0.1.');
    process.exit(1);
  }
}

console.log('🔄 Đang tiến hành reset môi trường demo...');

const prisma = resolve(root, 'node_modules/.bin/prisma');
const tsNode = resolve(root, 'node_modules/.bin/ts-node');

// 2. Drop và tạo lại schema public để vượt qua append-only triggers sạch sẽ
const resetSql = `DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;`;

try {
  execFileSync(prisma, ['db', 'execute', '--stdin', '--schema', 'prisma/schema.prisma'], {
    cwd: apiDir,
    input: resetSql,
    env: process.env,
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  console.log('✓ Đã khởi tạo lại schema public.');
} catch (e) {
  console.warn('Lỗi khi recreate schema:', e.message);
}

// 3. Migrate deploy & Re-seed
execFileSync(prisma, ['migrate', 'deploy'], { cwd: apiDir, env: process.env, stdio: 'inherit' });
execFileSync(tsNode, ['--transpile-only', 'prisma/seed.ts'], { cwd: apiDir, env: process.env, stdio: 'inherit' });
console.log('✓ Đã chạy lại seed dữ liệu.');

// 4. Xóa các file tạm trong tmp/ (giữ cấu trúc thư mục)
const tmpDir = resolve(root, 'tmp');
if (existsSync(tmpDir)) {
  const entries = readdirSync(tmpDir);
  for (const entry of entries) {
    if (entry === '.gitkeep') continue;
    try {
      rmSync(resolve(tmpDir, entry), { recursive: true, force: true });
    } catch {
      // bỏ qua nếu file đang bị khóa
    }
  }
  console.log('✓ Đã dọn dẹp thư mục tmp/.');
}

console.log('✅ Hoàn tất reset môi trường demo.');
