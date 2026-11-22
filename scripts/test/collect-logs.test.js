import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { collectLogs } from '../src/collect-logs.js';
import { temporary, server, event, retry } from './helpers.js';
const camel = e => ({ eventId: e.event_id, eventType: e.event_type, occurredAt: e.occurred_at, source: e.source, metadata: e.metadata });
test('1200 events across 3 pages; TC-12 duplicate-safe replay and future tail events', async t => {
  const dir = await temporary(t); let count = 1200; const limits = [];
  const apiUrl = await server(t, (req, res) => {
    const url = new URL(req.url, 'http://mock'); assert.equal(url.pathname, '/api/v1/events'); limits.push(url.searchParams.get('limit'));
    const start = Number(url.searchParams.get('cursor') ?? 0), end = Math.min(start + 500, count);
    res.end(JSON.stringify({ items: Array.from({ length: end - start }, (_, i) => camel(event(start + i))), nextCursor: end < count ? String(end) : null }));
  });
  const options = { apiUrl, outDir: path.join(dir, 'raw'), checkpointPath: path.join(dir, 'cp.json'), retry };
  assert.deepEqual(await collectLogs(options), { pages: 3, written: 1200, skippedDuplicate: 0 });
  assert.equal(JSON.parse(await readFile(options.checkpointPath)).cursor, '1000');
  assert.deepEqual(await collectLogs(options), { pages: 1, written: 0, skippedDuplicate: 200 });
  count = 1205; assert.equal((await collectLogs(options)).written, 5);
  const lines = (await readFile(path.join(options.outDir, 'events-20261121.jsonl'), 'utf8')).trim().split('\n'); assert.equal(lines.length, 1205); assert.equal(new Set(lines.map(line => JSON.parse(line).eventId)).size, 1205); assert.ok(limits.every(limit => limit === '500'));
});
test('page 2 failure preserves flushed page 1 checkpoint, restart has no duplicates', async t => {
  const dir = await temporary(t); let failing = true;
  const apiUrl = await server(t, (req, res) => { const second = new URL(req.url, 'http://m').searchParams.get('cursor'); if (second && failing) { res.statusCode = 500; res.end('{}'); } else res.end(JSON.stringify({ items: [event(second ? 2 : 1)], nextCursor: second ? null : 'second' })); });
  const options = { apiUrl, outDir: path.join(dir, 'raw'), checkpointPath: path.join(dir, 'cp.json'), retry };
  await assert.rejects(collectLogs(options), /HTTP 500/); assert.equal(JSON.parse(await readFile(options.checkpointPath)).cursor, 'second');
  failing = false; assert.equal((await collectLogs(options)).written, 1);
  assert.equal((await readFile(path.join(options.outDir, 'events-20261121.jsonl'), 'utf8')).trim().split('\n').length, 2);
});
test('crash after fsync before checkpoint plus torn tail recovers duplicate-safe', async t => {
  const dir = await temporary(t), outDir = path.join(dir, 'raw'), checkpointPath = path.join(dir, 'cp.json');
  const apiUrl = await server(t, (_, res) => res.end(JSON.stringify({ items: [event(1), event(2)], nextCursor: null })));
  await assert.rejects(collectLogs({ apiUrl, outDir, checkpointPath, retry, afterFlush() { throw new Error('injected crash'); } }), /injected crash/);
  const file = path.join(outDir, 'events-20261121.jsonl'); await writeFile(file, (await readFile(file, 'utf8')) + '{"event_id":"torn');
  const result = await collectLogs({ apiUrl, outDir, checkpointPath, retry }); assert.equal(result.written, 0); assert.equal(result.skippedDuplicate, 2); assert.equal((await readFile(file, 'utf8')).trim().split('\n').length, 2);
});
test('dry-run counts without output, checkpoint, locks or history', async t => {
  const dir = await temporary(t); const apiUrl = await server(t, (_, res) => res.end(JSON.stringify({ items: [event(1)], nextCursor: null })));
  assert.equal((await collectLogs({ apiUrl, outDir: path.join(dir, 'raw'), checkpointPath: path.join(dir, 'cp.json'), dryRun: true })).written, 1); assert.deepEqual(await readdir(dir), []);
});
test('complete final record without newline is retained before appending', async t => {
  const dir = await temporary(t), outDir = path.join(dir, 'raw'); await mkdir(outDir); await writeFile(path.join(outDir, 'events-20261121.jsonl'), JSON.stringify(event(1)));
  const apiUrl = await server(t, (_, res) => res.end(JSON.stringify({ items: [event(1), event(2)], nextCursor: null })));
  assert.equal((await collectLogs({ apiUrl, outDir, checkpointPath: path.join(dir, 'cp'), retry })).written, 1); assert.equal((await readFile(path.join(outDir, 'events-20261121.jsonl'), 'utf8')).trim().split('\n').length, 2);
});
