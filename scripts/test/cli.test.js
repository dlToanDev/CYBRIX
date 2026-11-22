import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { cli, temporary, server, event, body } from './helpers.js';
import { commandNames } from '../src/lib/commands.js';
test('global help and every command standalone --help succeeds', { timeout: 30000 }, async () => {
  const result = await cli(['--help']); assert.equal(result.code, 0); for (const command of commandNames) { assert.ok(result.stdout.includes(command)); const help = await cli([command, '--help']); assert.equal(help.code, 0, help.stderr); assert.ok(help.stdout.includes('--dry-run')); }
});
test('invalid command/flags/values/missing token all exit 2 without leaking environment', async () => {
  for (const args of [['unknown'], ['logs:collect', '--wat'], ['logs:collect'], ['logs:process'], ['seats:sync', '--input=x', '--batch-size=101'], ['jobs:retry', '--script=x', '--max=nope'], ['health:check', '--targets=wat'], ['report:daily', '--date=2026-02-30']]) {
    const result = await cli(args); assert.equal(result.code, 2, `${args}: ${result.stderr}`);
  }
  const result = await cli(['logs:collect'], { env: { CG_WORKER_TOKEN: '', OTHER_SECRET: 'WORKER_PRIVATE' } }); assert.equal(result.code, 2); assert.ok(!result.stderr.includes('WORKER_PRIVATE'));
});
test('CLI dry collection GET only: no automatic runs POST, output, lock or checkpoint', async t => {
  const dir = await temporary(t), methods = [];
  const api = await server(t, (req, res) => { methods.push(req.method); res.end(JSON.stringify({ items: [event('a')], nextCursor: null })); });
  const result = await cli(['logs:collect', '--dry-run', `--api=${api}`, `--out-dir=${dir}/raw`, `--checkpoint=${dir}/cp`], { env: { CG_WORKER_TOKEN: 'worker-test', CG_RUN_MANAGED: '' } });
  assert.equal(result.code, 0, result.stderr); assert.deepEqual(methods, ['GET']); assert.deepEqual(await readdir(dir), []);
});
test('CLI scheduler dry-run does not start cron or write history', async t => {
  const dir = await temporary(t); const result = await cli(['scheduler:start', '--dry-run'], { env: { CG_RUN_MANAGED: '' } }); assert.equal(result.code, 0); assert.equal(JSON.parse(result.stdout).jobs.length, 5); assert.deepEqual(await readdir(dir), []);
});
test('CLI automatic health history sends SERVICE_UNHEALTHY only on FAILED terminal record', async t => {
  const dir = await temporary(t); process.env.CG_OUTPUT_ROOT = dir;
  const calls = []; const api = await server(t, async (req, res) => { if (req.method === 'POST') { calls.push(await body(req)); res.statusCode = 201; res.end('{}'); } else { res.statusCode = 503; res.end('{}'); } });
  const result = await cli(['health:check', '--targets=api', `--api=${api}`], { env: { CG_RUN_MANAGED: '', CG_WORKER_TOKEN: 'test-worker' } }); assert.equal(result.code, 1); assert.equal(calls.length, 2); assert.equal(calls[0].status, 'RUNNING'); assert.equal(calls[0].metadata.eventType, undefined); assert.equal(calls[1].status, 'FAILED'); assert.equal(calls[1].metadata.eventType, 'SERVICE_UNHEALTHY');
  const output = JSON.parse(result.stdout); assert.equal(output.results.length, 1); assert.equal(output.failed, 1); assert.ok(await readFile(`${dir}/cli-history.jsonl`));
});
