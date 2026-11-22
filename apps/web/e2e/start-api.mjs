// Dựng API thật cho Playwright: schema riêng `e2e_web` trong DB test → migrate → seed → chạy API cổng 3100.
// Chỉ đụng tới schema e2e_web (do chính script này tạo), không đụng dữ liệu khác.
import { randomBytes } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../../..');
const apiDir = resolve(root, 'apps/api');
const require = createRequire(import.meta.url);
require('dotenv').config({ path: resolve(root, '.env') });

const SCHEMA = 'e2e_web';
const base = process.env.TEST_DATABASE_URL;
if (!base) throw new Error('Thiếu TEST_DATABASE_URL trong .env');
const url = new URL(base);
url.searchParams.set('schema', SCHEMA);
const DATABASE_URL = url.toString();
const seed = JSON.parse(readFileSync(resolve(here, 'seed.json'), 'utf8'));

const env = {
  ...process.env,
  ...seed,
  NODE_ENV: 'test',
  DATABASE_URL,
  PORT: '3100',
  CAMERA_SECRET_KEY: randomBytes(32).toString('base64'),
  CORS_ORIGINS: 'http://localhost:5174',
  LOGIN_RATE_LIMIT_PER_MINUTE: '1000',
};
const run = (cmd, args) => execFileSync(cmd, args, { cwd: apiDir, env, stdio: 'inherit' });
const prisma = resolve(root, 'node_modules/.bin/prisma');

execFileSync(prisma, ['db', 'execute', '--stdin', '--url', DATABASE_URL], {
  cwd: apiDir,
  env,
  input: `DROP SCHEMA IF EXISTS "${SCHEMA}" CASCADE; CREATE SCHEMA "${SCHEMA}";`,
  stdio: ['pipe', 'inherit', 'inherit'],
});
run(prisma, ['migrate', 'deploy']);
run('npm', ['run', 'build']);
run(resolve(root, 'node_modules/.bin/ts-node'), ['--transpile-only', 'prisma/seed.ts']);

const api = spawn('node', ['dist/main.js'], { cwd: apiDir, env, stdio: 'inherit' });
const stop = () => api.kill('SIGTERM');
process.on('SIGTERM', stop);
process.on('SIGINT', stop);
api.on('exit', (code) => process.exit(code ?? 0));
