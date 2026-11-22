import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { syncSeats } from '../src/sync-seats.js';
import { temporary, server, seat, body } from './helpers.js';
test('seat batch schema rejects locally, retries 503, preserves all API statuses and resumes', async t => {
  const dir = await temporary(t), input = path.join(dir, 'seats.jsonl'), checkpointPath = path.join(dir, 'cp.json');
  const invalid = seat('bad'); delete invalid.observed_at;
  await writeFile(input, [seat('accepted'), invalid, seat('duplicate'), seat('stale'), seat('rejected')].map(JSON.stringify).join('\n'));
  let calls = 0;
  const apiUrl = await server(t, async (req, res) => { calls++; const data = await body(req); assert.equal(data.observations.length, 4); if (calls === 1) { res.statusCode = 503; res.end('{}'); return; } res.statusCode = 202; res.end(JSON.stringify({ results: data.observations.map(o => ({ eventId: o.event_id, status: o.event_id })) })); });
  const options = { input, apiUrl, checkpointPath, retry: { retries: 1, baseDelayMs: 1 } };
  assert.deepEqual(await syncSeats(options), { sent: 4, accepted: 1, duplicate: 1, stale: 1, rejected: 2 }); assert.equal(calls, 2);
  assert.equal(JSON.parse(await readFile(checkpointPath)).line, 5); assert.equal((await syncSeats(options)).sent, 0);
});
test('replay after remote success with lost checkpoint is duplicate-safe', async t => {
  const dir = await temporary(t), input = path.join(dir, 'seats.jsonl'); await writeFile(input, JSON.stringify(seat('s1')));
  const seen = new Set();
  const apiUrl = await server(t, async (req, res) => { const data = await body(req); const results = data.observations.map(o => { const status = seen.has(o.event_id) ? 'duplicate' : 'accepted'; seen.add(o.event_id); return { eventId: o.event_id, status }; }); res.end(JSON.stringify({ results })); });
  assert.equal((await syncSeats({ input, apiUrl, checkpointPath: path.join(dir, 'cp1') })).accepted, 1);
  assert.equal((await syncSeats({ input, apiUrl, checkpointPath: path.join(dir, 'lost-cp') })).duplicate, 1);
});
test('dry seat sync sends nothing and writes no checkpoint', async t => {
  const dir = await temporary(t), input = path.join(dir, 'seats.jsonl'); await writeFile(input, JSON.stringify(seat('1')));
  const result = await syncSeats({ input, apiUrl: 'http://127.0.0.1:1', checkpointPath: path.join(dir, 'cp'), dryRun: true }); assert.equal(result.sent, 1); assert.deepEqual(await readdir(dir), ['seats.jsonl']);
});
