import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { detectCandidates, detectRules } from '../src/detect-rules.js';
import { detect as failedLogin } from '../src/rules/failed-login.js';
import { loadRules } from '../src/lib/rules.js';
import { validateAnomaly } from '../src/lib/contracts.js';
import { temporary, event, server, body } from './helpers.js';
const config = loadRules();
test('five failures in four minutes trigger; six minutes do not; ten continuous hits obey cooldown', () => {
  const make = (count, step) => Array.from({ length: count }, (_, i) => event(`login-${i}`, 'AUTH_LOGIN_FAILED', i * step));
  assert.equal(failedLogin(make(5, 60), config.failed_login_burst).length, 1);
  assert.equal(failedLogin(make(5, 90), config.failed_login_burst).length, 0);
  assert.equal(failedLogin(make(10, 20), config.failed_login_burst).length, 1);
  const next = [...make(5, 60), ...Array.from({ length: 5 }, (_, i) => event(`later-${i}`, 'AUTH_LOGIN_FAILED', 1140 + i * 60))];
  assert.equal(failedLogin(next, config.failed_login_burst).length, 2);
});
test('group key isolates identities and IPs, access burst and VN off-hours boundaries', () => {
  assert.equal(detectCandidates([event('a'), event('b'), event('c'), event('d'), event('e', undefined, 0, { actor_id: 'u2' })]).length, 0);
  assert.equal(detectCandidates(Array.from({ length: 3 }, (_, i) => event(i, 'ACCESS_DENIED', i * 30)))[0].rule_id, 'access_denied_burst');
  const changes = ['2026-11-21T16:30:00Z', '2026-11-21T03:00:00Z', '2026-11-21T00:00:00Z', '2026-11-21T16:00:00Z'].map((time, i) => event(i, 'PRICE_CHANGED', 0, { occurred_at: time }));
  const hits = detectCandidates(changes); assert.equal(hits.length, 2); assert.ok(hits.every(c => c.rule_id === 'off_hours_sensitive_change'));
});
test('seat rule requires known mismatch, duration >=180, and cooldown; UNKNOWN does not imply EMPTY', () => {
  const hits = detectCandidates([event('a', 'SEAT_OCCUPANCY_CHANGED', 0, { metadata: { occupancy: 'UNKNOWN', durationSeconds: 999 } }), event('b', 'SEAT_OCCUPIED_NO_SESSION', 1, { metadata: { durationSeconds: 179 } }), event('c', 'SEAT_OCCUPIED_NO_SESSION', 2, { metadata: { durationSeconds: 180 } }), event('d', 'SEAT_OCCUPIED_NO_SESSION', 3, { metadata: { durationSeconds: 200 } })]);
  assert.equal(hits.length, 1); assert.deepEqual(hits[0].source_event_ids, ['c']);
});
test('shared parity fixture is exact, covers all five rules, and marks simulated provenance', async () => {
  const root = 'packages/shared-contracts/fixtures/rules-parity/';
  const events = (await readFile(`${root}events.jsonl`, 'utf8')).trim().split('\n').map(JSON.parse);
  const expected = JSON.parse(await readFile(`${root}expected-candidates.json`)); const candidates = detectCandidates(events.reverse());
  assert.deepEqual(candidates, expected); assert.equal(new Set(candidates.map(c => c.rule_id)).size, 5);
  assert.ok(candidates.every(c => c.summary.startsWith('[SIMULATED]') && validateAnomaly({ ...c, producer: 'WORKER' })));
  const real = events.map(e => ({ ...e, source: 'API' })); assert.ok(detectCandidates(real).every(c => !c.summary.includes('[SIMULATED]')));
  real.find(e => e.event_type === 'AUTH_LOGIN_FAILED').metadata.synthetic = true; assert.ok(detectCandidates(real)[0].summary.startsWith('[SIMULATED]'));
});
test('post includes WORKER, schema-valid payload and stable idempotency header; dry-run never posts/writes', async t => {
  const dir = await temporary(t), input = path.join(dir, 'events.jsonl'), output = path.join(dir, 'candidates.json');
  await writeFile(input, Array.from({ length: 5 }, (_, i) => JSON.stringify(event(i))).join('\n'));
  const payloads = [], keys = [];
  const apiUrl = await server(t, async (req, res) => { payloads.push(await body(req)); keys.push(req.headers['idempotency-key']); res.statusCode = 201; res.end('{"id":"anomaly","alertId":"alert"}'); });
  await detectRules({ input, output, post: true, apiUrl, dryRun: true }); assert.equal(payloads.length, 0); assert.deepEqual(await readdir(dir), ['events.jsonl']);
  await detectRules({ input, output, post: true, apiUrl }); await detectRules({ input, output, post: true, apiUrl }); assert.equal(payloads.length, 2); assert.ok(payloads.every(validateAnomaly)); assert.equal(keys[0], keys[1]); assert.match(keys[0], /^[0-9a-f]{64}$/); assert.ok(payloads[0].summary.startsWith('[SIMULATED]'));
});
