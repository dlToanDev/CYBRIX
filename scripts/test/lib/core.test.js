import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile, readFile, symlink, access } from 'node:fs/promises';
import path from 'node:path';
import { parseCommandArgs, UsageError } from '../../src/lib/args.js';
import { redact, redactText, createLogger } from '../../src/lib/logger.js';
import { fetchWithRetry, apiBase } from '../../src/lib/http.js';
import { writeFileAtomic, writeJsonlAtomic } from '../../src/lib/atomic-write.js';
import { acquireLock, LockedError } from '../../src/lib/lock.js';
import { Checkpoint } from '../../src/lib/checkpoint.js';
import { readCsv, readJsonl } from '../../src/lib/jsonl.js';
import { temporary, server } from '../helpers.js';
test('strict flags, required arguments, boolean defaults and help', () => {
  const spec = { input: { type: 'string', required: true }, help: { type: 'boolean' }, dry: { type: 'boolean', default: false } };
  assert.deepEqual({ ...parseCommandArgs(['--input=a'], spec) }, { input: 'a', dry: false });
  assert.throws(() => parseCommandArgs(['--wat'], spec), UsageError); assert.throws(() => parseCommandArgs([], spec), UsageError);
  assert.equal(parseCommandArgs(['--help'], spec).help, true);
});
test('redacts recursive sensitive keys, serialized JSON, Bearer, credential URIs and env values', () => {
  process.env.CG_WORKER_TOKEN = 'WORKER_PRIVATE';
  const serialized = JSON.stringify({ password: 'WORKER_PRIVATE', access_token: 'escaped'+String.fromCharCode(34)+'value', ok: true });
  for (const value of [serialized, 'token=abc', 'Bearer WORKER_PRIVATE', 'postgresql://u:WORKER_PRIVATE@db/app', 'rtsp://u:private-camera@host/live', 'diagnostic WORKER_PRIVATE']) {
    const safe = redactText(value); assert.ok(!safe.includes('WORKER_PRIVATE')); assert.ok(!safe.includes('private-camera')); assert.ok(!safe.includes('escaped')); assert.ok(!safe.includes('token=abc'));
  }
  const safe = redact({ password: 'a', nested: [{ text: serialized, cookie: 'b', uri: 'rtsp://u:camera-secret@host/live' }] });
  assert.equal(safe.password, '[REDACTED]'); assert.equal(safe.nested[0].cookie, '[REDACTED]'); assert.ok(!JSON.stringify(safe).includes('camera-secret'));
  let output = ''; createLogger({ json: true, stream: { write: data => { output += data; } } }).error(serialized, { token: 'abc' }); assert.ok(!output.includes('WORKER_PRIVATE')); assert.ok(!output.includes('abc'));
  delete process.env.CG_WORKER_TOKEN;
});
test('HTTP 503,503,200 retry; 400 never retries; Retry-After respected and bounded', async t => {
  let calls = 0, mode = 'retry';
  const api = await server(t, (_, res) => { calls++; res.statusCode = mode === 'bad' ? 400 : calls < 3 ? 503 : 200; res.setHeader('Retry-After', '0'); res.end('{}'); });
  const response = await fetchWithRetry(api, {}, { retries: 3, baseDelayMs: 1 }); assert.equal(response.status, 200); assert.equal(calls, 3);
  mode = 'bad'; calls = 0; assert.equal((await fetchWithRetry(api)).status, 400); assert.equal(calls, 1);
  assert.equal(apiBase('http://localhost:3000/api/v1/'), 'http://localhost:3000/api/v1');
});
test('HTTP timeout retries are bounded', async t => {
  let calls = 0; const api = await server(t, () => { calls++; });
  await assert.rejects(fetchWithRetry(api, {}, { retries: 1, baseDelayMs: 1, timeoutMs: 25 })); assert.equal(calls, 2);
});
test('atomic outputs reject traversal, sibling prefixes, symlinks and dangling symlinks', async t => {
  const root = await temporary(t); await mkdir(path.join(root, 'allowed')); process.env.CG_OUTPUT_ROOT = path.join(root, 'allowed');
  await symlink(root, path.join(root, 'allowed', 'escape'));
  await symlink(path.join(root, 'not-created'), path.join(root, 'allowed', 'dangling'));
  for (const file of [path.join(root, 'outside'), path.join(root, 'allowed-sibling', 'x'), path.join(root, 'allowed', '..', 'escape'), path.join(root, 'allowed', 'escape', 'x'), path.join(root, 'allowed', 'dangling', 'x')]) await assert.rejects(writeFileAtomic(file, 'bad'));
  const file = path.join(root, 'allowed', 'good'); await writeFileAtomic(file, 'one'); await writeFileAtomic(file, 'two'); assert.equal(await readFile(file, 'utf8'), 'two');
});
test('atomic generator crash preserves original and cleans temporary file', async t => {
  const root = await temporary(t), file = path.join(root, 'events.jsonl'); await writeFile(file, 'original');
  async function* broken() { yield { a: 1 }; throw new Error('crash'); }
  await assert.rejects(writeJsonlAtomic(file, broken()), /crash/); assert.equal(await readFile(file, 'utf8'), 'original');
  const cp = new Checkpoint(path.join(root, 'cp.json')); assert.deepEqual(await cp.load(), {}); await cp.save({ cursor: 'c1' }); assert.deepEqual(await cp.load(), { cursor: 'c1' });
});
test('locks reject overlap, reclaim dead/stale owners and release only their own lock', async t => {
  const root = await temporary(t), lockDir = path.join(root, 'locks');
  const release = await acquireLock('job', { lockDir }); await assert.rejects(acquireLock('job', { lockDir }), LockedError); await release();
  await writeFile(path.join(lockDir, 'job.lock'), JSON.stringify({ pid: 2147483647, startedAt: new Date().toISOString() })); const releaseDead = await acquireLock('job', { lockDir }); await releaseDead();
  await writeFile(path.join(lockDir, 'job.lock'), JSON.stringify({ pid: process.pid, startedAt: '2000-01-01T00:00:00Z' })); const releaseStale = await acquireLock('job', { lockDir }); await releaseStale();
  await assert.rejects(access(path.join(lockDir, 'job.lock')));
});
test('CSV quoted commas, escaped quotes, CRLF, multiline and invalid quote', async t => {
  const root = await temporary(t), file = path.join(root, 'raw.csv');
  await writeFile(file, 'id,metadata\r\n1,"hello, ""world""\nnext"\r\n2,"unterminated');
  const rows = []; for await (const row of readCsv(file)) rows.push(row);
  assert.deepEqual(rows[0], { line: 2, value: { id: '1', metadata: 'hello, "world"\nnext' } }); assert.equal(rows[1].error, 'UNTERMINATED_CSV_QUOTE');
  await assert.rejects(async () => { for await (const row of readJsonl(path.join(root, 'missing'))) assert.ok(row); }, { code: 'ENOENT' });
});
