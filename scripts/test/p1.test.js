import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import { generateReport } from '../src/generate-report.js';
import { checkStatus, databaseEndpoint } from '../src/check-status.js';
import { backupDatabase, dumpDatabase, checksum } from '../src/backup-database.js';
import { sendAlerts } from '../src/send-alerts.js';
import { retryJobs } from '../src/retry-jobs.js';
import { localHistory } from '../src/job-history.js';
import { temporary, server, event, retry, body } from './helpers.js';
test('daily Markdown snapshot uses VN date, integer revenue, session dedup and SIMULATED provenance', async t => {
  const dir = await temporary(t), output = path.join(dir, 'report.md');
  const result = await generateReport({ date: '2026-11-21', output }); assert.equal(result.processed, 16); assert.equal(result.revenueVnd, '25000'); assert.equal(result.sessions, 1); assert.equal(result.simulated, true);
  assert.equal(await readFile(output, 'utf8'), await readFile('scripts/test/fixtures/daily-report.md', 'utf8'));
  const input = path.join(dir, 'boundary.jsonl'); await writeFile(input, [event('a', 'SESSION_STARTED', 0, { occurred_at: '2026-11-20T17:01:00Z' }), event('b', 'SESSION_STARTED', 0, { occurred_at: '2026-11-21T17:01:00Z' })].map(JSON.stringify).join('\n'));
  assert.equal((await generateReport({ input, date: '2026-11-21', output, format: 'csv' })).processed, 1);
});
test('health checks retain all targets and timeout failing probes', async () => {
  const result = await checkStatus({ targets: ['api', 'db', 'web'], timeoutMs: 20, probes: { api: async () => 'OK', db: async () => { throw new Error('dead'); }, web: () => new Promise(() => {}) } });
  assert.equal(result.results.length, 3); assert.equal(result.failed, 2); assert.equal(result.results[0].ok, true); assert.equal(result.runMetadata.eventType, 'SERVICE_UNHEALTHY');
});
test('backup checksum, credential environment, retention touches only own filename pattern', async t => {
  const dir = await temporary(t), outputDir = path.join(dir, 'backups'); process.env.PGDATABASE = 'cyberguard'; process.env.PGPASSWORD = 'private-password';
  const calls = []; const dump = async (args, env) => { calls.push({ args, env }); await writeFile(args[2], 'AUTHORIZED TEST DUMP\n'); };
  for (let i = 0; i < 9; i++) await backupDatabase({ outputDir, keep: 7, dump, now: new Date(Date.UTC(2026, 10, i + 1)) });
  await writeFile(path.join(outputDir, 'unrelated.dump'), 'retain'); await writeFile(path.join(outputDir, 'not-cyberguard.dump.sha256'), 'retain');
  const result = await backupDatabase({ outputDir, keep: 7, dump, now: new Date('2026-11-21T03:00:00Z') });
  assert.equal((await readdir(outputDir)).filter(name => /^cyberguard-.*\.dump$/.test(name)).length, 7); assert.equal(await checksum(result.file), result.sha256); assert.ok((await readFile(`${result.file}.sha256`, 'utf8')).startsWith(result.sha256));
  assert.equal(await readFile(path.join(outputDir, 'unrelated.dump'), 'utf8'), 'retain'); assert.equal(calls[0].env.PGPASSWORD, 'private-password'); assert.ok(calls.every(c => !c.args.join(' ').includes('private-password')));
  const plan = await backupDatabase({ outputDir: path.join(dir, 'dry'), dryRun: true }); assert.equal(plan.processed, 0); assert.ok(!(await readdir(dir)).includes('dry'));
  delete process.env.PGPASSWORD; delete process.env.PGDATABASE;
});
test('pg_dump spawn is argv-only with no password and handles exit failure', async () => {
  let invocation;
  const spawnImpl = (command, args, options) => { invocation = { command, args, options }; const child = new EventEmitter(); queueMicrotask(() => child.emit('close', 0)); return child; };
  await dumpDatabase(['--format=custom', '--file', '/tmp/out', 'cyberguard'], { PGPASSWORD: 'secret' }, { spawnImpl });
  assert.equal(invocation.command, 'pg_dump'); assert.equal(invocation.options.shell, false); assert.equal(invocation.options.env.PGPASSWORD, 'secret'); assert.ok(!invocation.args.includes('secret'));
  await assert.rejects(dumpDatabase([], {}, { spawnImpl: () => { const child = new EventEmitter(); queueMicrotask(() => child.emit('close', 1)); return child; } }), /failed/);
});
test('alerts page through all OPEN entries, simulated deterministic outbox, checkpoint dedup', async t => {
  const dir = await temporary(t), checkpointPath = path.join(dir, 'cp.json'), outDir = path.join(dir, 'outbox'); delete process.env.ALERT_WEBHOOK_URL;
  const pages = []; const apiUrl = await server(t, (req, res) => { const url = new URL(req.url, 'http://m'); assert.equal(url.searchParams.get('status'), 'OPEN'); assert.equal(url.searchParams.get('since'), '2026-11-21T00:00:00Z'); const page = Number(url.searchParams.get('page')); pages.push(page); res.end(JSON.stringify({ items: [{ id: page === 1 ? 'alert-1' : 'alert-2', summary: '[SIMULATED] review' }], total: 101 })); });
  const options = { apiUrl, checkpointPath, outDir, channel: 'webhook', since: '2026-11-21T00:00:00Z', retry };
  assert.equal((await sendAlerts({ ...options, dryRun: true })).sent, 2); assert.deepEqual(await readdir(dir), []);
  const first = await sendAlerts(options); assert.equal(first.sent, 2); assert.equal(first.delivery, 'SIMULATED'); const files = await readdir(outDir); assert.equal(files.length, 2); assert.equal(JSON.parse(await readFile(path.join(outDir, files[0]))).delivery, 'SIMULATED');
  assert.equal((await sendAlerts(options)).sent, 0); assert.deepEqual(pages, [1, 2, 1, 2, 1, 2]);
});
test('explicit webhook sends JSON with stable idempotency key and retry does not lose dedup', async t => {
  const dir = await temporary(t); let sent = 0; const keys = [];
  const webhook = await server(t, async (req, res) => { sent++; assert.equal((await body(req)).id, 'a'); keys.push(req.headers['idempotency-key']); res.end('{}'); }); process.env.ALERT_WEBHOOK_URL = webhook;
  const apiUrl = await server(t, (_, res) => res.end('{"items":[{"id":"a"}],"total":1}'));
  const options = { apiUrl, channel: 'webhook', checkpointPath: path.join(dir, 'cp'), retry };
  await sendAlerts(options); await sendAlerts(options); assert.equal(sent, 1); assert.match(keys[0], /^[a-f0-9]{64}$/); delete process.env.ALERT_WEBHOOK_URL;
});
test('retry uses new run keys, backoff bound and never exceeds max across invocations', async t => {
  const dir = await temporary(t), historyPath = path.join(dir, 'history'); delete process.env.CG_WORKER_TOKEN;
  await writeFile(historyPath, JSON.stringify({ scriptName: 'collect-logs', runKey: 'original', status: 'FAILED', startedAt: '2026-11-21T00:00:00Z', metadata: { command: 'logs:collect', args: ['--from=2026-11-20'] } })+'\n');
  let calls = 0; const keys = []; const runner = async (command, args, context) => { calls++; keys.push(context.runKey); assert.equal(command, 'logs:collect'); assert.deepEqual(args, ['--from=2026-11-20']); throw new Error('retry failed'); };
  const options = { script: 'collect-logs', max: 3, historyPath, runner, baseDelayMs: 1 };
  assert.equal((await retryJobs({ ...options, dryRun: true })).attempts, 0); assert.equal(calls, 0);
  assert.equal((await retryJobs(options)).attempts, 3); assert.equal(calls, 3); assert.deepEqual(keys, ['original-retry-1', 'original-retry-2', 'original-retry-3']); assert.equal((await retryJobs(options)).attempts, 0); assert.equal(calls, 3);
  assert.equal((await localHistory(historyPath)).filter(r => r.status === 'FAILED').length, 4);
});
test('retry stops on success and does not retry a recovered original again', async t => {
  const dir = await temporary(t), historyPath = path.join(dir, 'history'); await writeFile(historyPath, JSON.stringify({ scriptName: 'collect-logs', runKey: 'original', status: 'FAILED', startedAt: '2026-11-21T00:00:00Z' })+'\n');
  let calls = 0; const options = { script: 'collect-logs', historyPath, baseDelayMs: 1, runner: async () => { calls++; if (calls === 1) throw new Error('once'); return { processed: 2, failed: 0 }; } };
  assert.equal((await retryJobs(options)).attempts, 2); assert.equal(calls, 2); assert.equal((await retryJobs(options)).attempts, 0);
});

test('database endpoint derives DATABASE_URL host/port and honors explicit PG overrides', () => {
  assert.deepEqual(databaseEndpoint({ DATABASE_URL: 'postgresql://u:secret@db:55432/cyberguard' }), { host: 'db', port: 55432 });
  assert.deepEqual(databaseEndpoint({ DATABASE_URL: 'postgresql://u:secret@db:55432/cyberguard', PGHOST: 'override', PGPORT: '6543' }), { host: 'override', port: 6543 });
});
test('API health HTTP 200 with degraded database is unhealthy', async t => {
  let degraded = true;
  const apiUrl = await server(t, (_, res) => res.end(JSON.stringify(degraded ? { status: 'degraded', db: 'down' } : { status: 'ok', db: 'up' })));
  assert.equal((await checkStatus({ apiUrl, targets: ['api'] })).failed, 1);
  degraded = false; assert.equal((await checkStatus({ apiUrl, targets: ['api'] })).failed, 0);
});
