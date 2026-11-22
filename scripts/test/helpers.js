import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
process.chdir(fileURLToPath(new URL('../../', import.meta.url)));
export const exec = promisify(execFile);
export const retry = { retries: 0, baseDelayMs: 1, timeoutMs: 300 };
export async function temporary(t) { const dir = await mkdtemp(path.join(tmpdir(), 'cyberguard-scripts-')); t.after(() => rm(dir, { recursive: true, force: true })); process.env.CG_OUTPUT_ROOT = dir; return dir; }
export async function server(t, handler) {
  const instance = createServer((req, res) => { res.setHeader('Content-Type', 'application/json'); Promise.resolve(handler(req, res)).catch(error => { res.statusCode = 500; res.end(JSON.stringify({ error: error.message })); }); });
  await new Promise((resolve, reject) => { instance.once('error', reject); instance.listen(0, '127.0.0.1', resolve); });
  t.after(() => new Promise(resolve => { instance.close(resolve); instance.closeAllConnections(); }));
  return `http://127.0.0.1:${instance.address().port}`;
}
export async function body(req) { let data = ''; for await (const part of req) data += part; return JSON.parse(data); }
export function event(id, type = 'AUTH_LOGIN_FAILED', seconds = 0, overrides = {}) { return { event_id: String(id), event_type: type, occurred_at: new Date(Date.UTC(2026, 10, 21, 3, 0, seconds)).toISOString(), actor_id: 'u1', actor_type: 'USER', entity_type: null, entity_id: null, request_id: null, severity: 'LOW', source: 'SIMULATED', zone_code: null, metadata: { ip: '192.0.2.1' }, ...overrides }; }
export function seat(id, overrides = {}) { return { schema_version: '1.0', event_id: String(id), camera_id: 'cam-a', seat_id: 'S-08', occupancy: 'UNKNOWN', confidence: 0, observed_at: '2026-11-22T03:00:00Z', source: 'SIMULATED', ...overrides }; }
export async function cli(args, { env = {}, nodeArgs = [] } = {}) { try { const result = await exec(process.execPath, [...nodeArgs, 'scripts/src/cli.js', ...args], { cwd: process.cwd(), env: { ...process.env, CG_WORKER_TOKEN: '', CG_SEATSYNC_TOKEN: '', CG_RUN_MANAGED: '1', CG_HISTORY_PATH: path.join(process.env.CG_OUTPUT_ROOT?.split(path.delimiter)[0] || '/tmp', 'cli-history.jsonl'), CG_LOCK_DIR: path.join(process.env.CG_OUTPUT_ROOT?.split(path.delimiter)[0] || '/tmp', 'cli-locks'), ...env }, maxBuffer: 4 * 1024 * 1024 }); return { ...result, code: 0 }; } catch (e) { return { stdout: e.stdout ?? '', stderr: e.stderr ?? '', code: e.code }; } }
