import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { startScheduler, spawnCommand, validateJobs } from '../src/scheduler.js';
import { recordRun, localHistory, jobHistory } from '../src/job-history.js';
import { temporary, server, retry, body } from './helpers.js';
const job = (name = 'job') => ({ name, cron: '* * * * *', command: 'health:check', args: ['--targets=api'] });
const fakeSchedule = () => ({ stop() {}, destroy() {} });
test('overlapping job records SKIPPED; stop waits for active completion', async t => {
  const dir = await temporary(t), historyPath = path.join(dir, 'history'), lockDir = path.join(dir, 'locks');
  let release; const gate = new Promise(resolve => { release = resolve; });
  const scheduler = startScheduler([job()], { historyPath, lockDir, schedule: fakeSchedule, runner: async () => { await gate; return { processed: 2, failed: 0 }; } });
  const first = scheduler.run('job'); await scheduler.run('job');
  let stopped = false; const stopping = scheduler.stop().then(() => { stopped = true; }); await delay(20); assert.equal(stopped, false); release(); await first; await stopping;
  const records = await localHistory(historyPath); assert.equal(records.filter(r => r.status === 'SKIPPED').length, 1); assert.equal(records.filter(r => r.status === 'SUCCEEDED').length, 1);
});
test('job failure and timeout record FAILED without stopping other jobs', async t => {
  const dir = await temporary(t), historyPath = path.join(dir, 'history');
  const scheduler = startScheduler([job('bad'), job('good'), { ...job('slow'), timeoutMs: 20 }], { historyPath, lockDir: path.join(dir, 'locks'), schedule: fakeSchedule, runner: async j => { if (j.name === 'bad') throw new Error('exit 1'); if (j.name === 'slow') await delay(80); return { processed: 1, failed: 0 }; } });
  assert.equal((await scheduler.run('bad')).failed, 1); assert.equal((await scheduler.run('good')).processed, 1); assert.equal((await scheduler.run('slow')).failed, 1); await scheduler.stop();
  const records = await localHistory(historyPath); assert.deepEqual(records.map(r => r.status), ['FAILED', 'SUCCEEDED', 'FAILED']); assert.match(records[2].errorSummary, /timed out/);
});
test('actual allowlisted child exit 1 is FAILED and scheduler runs next child successfully', async t => {
  const dir = await temporary(t), historyPath = path.join(dir, 'history');
  const scheduler = startScheduler([{ ...job('bad'), command: 'logs:process', args: ['--input=/missing', `--output=${dir}/out`] }, { ...job('good'), command: 'report:daily', args: ['--date=2026-11-21', `--output=${dir}/report.md`] }], { historyPath, lockDir: path.join(dir, 'locks'), schedule: fakeSchedule });
  assert.equal((await scheduler.run('bad')).failed, 1); assert.equal((await scheduler.run('good')).processed, 16); await scheduler.stop(); assert.deepEqual((await localHistory(historyPath)).map(r => r.status), ['FAILED', 'SUCCEEDED']);
});
test('safe spawn forbids shell commands and child import has no execution side effects', async () => {
  assert.throws(() => validateJobs([{ ...job(), command: 'sh' }]), /unsafe/); assert.throws(() => spawnCommand('rm', ['-rf', '/']), /allowlisted/); assert.throws(() => validateJobs([{ ...job(), args: '&& echo bad' }]), /unsafe/);
});
test('recordRun writes camelCase RUNNING then FAILED locally when API is down; sanitizes diagnostics', async t => {
  const dir = await temporary(t), historyPath = path.join(dir, 'history'); process.env.CG_WORKER_TOKEN = 'WORKER_PRIVATE';
  let calls = 0; const apiUrl = await server(t, (_, res) => { calls++; res.statusCode = 503; res.end('{}'); });
  await assert.rejects(recordRun(async () => { throw new Error('{"password":"WORKER_PRIVATE"} postgresql://u:db-private@host/db rtsp://u:camera-private@host/live'); }, { scriptName: 'demo', runKey: 'failed-original', historyPath, apiUrl, retry, metadata: { nested: { token: 'nested-private', detail: '{"password":"WORKER_PRIVATE"}' } } }));
  const raw = await readFile(historyPath, 'utf8'); assert.ok(!raw.includes('WORKER_PRIVATE')); assert.ok(!raw.includes('db-private')); assert.ok(!raw.includes('camera-private')); assert.ok(!raw.includes('nested-private'));
  const records = raw.trim().split('\n').map(JSON.parse); assert.deepEqual(records.map(r => r.status), ['RUNNING', 'FAILED']); assert.equal(records[0].finishedAt, undefined); assert.ok(records[1].finishedAt.endsWith('Z')); assert.equal(calls, 2);
  assert.equal((await jobHistory({ historyPath, apiUrl, retry }))[0].status, 'FAILED'); delete process.env.CG_WORKER_TOKEN;
});
test('health metadata is posted only with terminal FAILED; terminal run keys cannot regress', async t => {
  const dir = await temporary(t), historyPath = path.join(dir, 'history'); process.env.CG_WORKER_TOKEN = 'test-worker';
  const requests = []; const apiUrl = await server(t, async (req, res) => { requests.push(await body(req)); res.statusCode = 201; res.end('{}'); });
  await recordRun(async () => ({ processed: 1, failed: 1, runMetadata: { eventType: 'SERVICE_UNHEALTHY' } }), { scriptName: 'check-status', runKey: 'health-1', metadata: { eventType: 'SERVICE_UNHEALTHY' }, apiUrl, historyPath, retry });
  assert.equal(requests[0].metadata.eventType, undefined); assert.equal(requests[1].metadata.eventType, 'SERVICE_UNHEALTHY'); assert.equal(requests[1].status, 'FAILED');
  await assert.rejects(recordRun(async () => ({}), { scriptName: 'check-status', runKey: 'health-1', apiUrl, historyPath }), /terminal/); assert.equal(requests.length, 2); delete process.env.CG_WORKER_TOKEN;
});
test('history pages camelCase API records and merges local terminal state over stale RUNNING', async t => {
  const dir = await temporary(t), historyPath = path.join(dir, 'history'); process.env.CG_WORKER_TOKEN = 'test-worker';
  await writeFile(historyPath, JSON.stringify({ scriptName: 'job', runKey: 'local', status: 'FAILED', startedAt: '2026-11-21T01:00:00Z' })+'\n');
  const pages = []; const apiUrl = await server(t, (req, res) => { const page = Number(new URL(req.url, 'http://m').searchParams.get('page')); pages.push(page); res.end(JSON.stringify({ items: page === 1 ? [{ scriptName: 'job', runKey: 'local', status: 'RUNNING', startedAt: '2026-11-21T01:00:00Z' }] : [{ scriptName: 'job', runKey: 'remote', status: 'SUCCEEDED', startedAt: '2026-11-21T02:00:00Z' }], total: 101 })); });
  const rows = await jobHistory({ historyPath, apiUrl, all: true }); assert.deepEqual(pages, [1, 2]); assert.equal(rows.length, 2); assert.equal(rows.find(r => r.runKey === 'local').status, 'FAILED'); delete process.env.CG_WORKER_TOKEN;
});
