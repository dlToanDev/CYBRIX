import test from 'node:test';
import assert from 'node:assert/strict';
import { writeFile, readFile, open, readdir } from 'node:fs/promises';
import path from 'node:path';
import { normalizeEvent, processLogs } from '../src/process-logs.js';
import { temporary, event, cli } from './helpers.js';
test('normalizes camelCase, timezone offset, enum validation and metadata redaction', () => {
  const result = normalizeEvent({ eventId: 'c1', eventType: 'AUTH_LOGIN_FAILED', occurredAt: '2026-11-21T10:00:00+07:00', source: 'SIMULATED', metadata: { token: 'abc', nested: 'postgresql://u:secret@db/app' } });
  assert.equal(result.ok, true); assert.equal(result.value.occurred_at, '2026-11-21T03:00:00.000Z'); assert.equal(result.value.metadata.token, '[REDACTED]'); assert.ok(!result.value.metadata.nested.includes('secret'));
  assert.equal(normalizeEvent(event('1', 'UNKNOWN_EVENT')).reason, 'UNKNOWN_EVENT_TYPE'); assert.equal(normalizeEvent(event('1', undefined, 0, { occurred_at: '2026-11-21T10:00:00' })).reason, 'NO_TIMEZONE');
});
test('mixed JSONL: byte-exact normalized output, rejects and dedup; strict exit 1', async t => {
  const dir = await temporary(t), input = path.join(dir, 'input.jsonl'), output = path.join(dir, 'output.jsonl');
  await writeFile(input, `${JSON.stringify(event('1'))}\n{broken\n${JSON.stringify(event('1'))}\n${JSON.stringify(event('2', 'WRONG'))}\n`);
  assert.deepEqual(await processLogs({ input, output }), { processed: 1, skipped: 1, failed: 2 });
  assert.equal(await readFile(output, 'utf8'), `${JSON.stringify(normalizeEvent(event('1')).value)}\n`);
  assert.deepEqual(JSON.parse(await readFile(`${output}.summary.json`)), { processed: 1, skipped: 1, failed: 2 });
  assert.equal((await readFile(`${output}.rejects.jsonl`, 'utf8')).trim().split('\n').length, 2);
  assert.equal((await cli(['logs:process', `--input=${input}`, `--output=${output}`, '--strict'])).code, 1);
  assert.equal((await cli(['logs:process', `--input=${input}`, `--output=${output}`])).code, 0);
});
test('CSV output roundtrips nested JSON, commas, quotes and multiline strings', async t => {
  const dir = await temporary(t), input = path.join(dir, 'in.jsonl'), csv = path.join(dir, 'out.csv'), output = path.join(dir, 'out.jsonl');
  const value = event('1', undefined, 0, { metadata: { text: 'hello, "friend"\nsecond line' } });
  await writeFile(input, JSON.stringify(value)); await processLogs({ input, output: csv }); await processLogs({ input: csv, output, format: 'csv' });
  assert.equal(await readFile(output, 'utf8'), `${JSON.stringify(normalizeEvent(value).value)}\n`);
});
test('process dry-run creates no output siblings', async t => {
  const dir = await temporary(t), input = path.join(dir, 'in.jsonl'); await writeFile(input, JSON.stringify(event('1')));
  assert.equal((await processLogs({ input, output: path.join(dir, 'out'), dryRun: true })).processed, 1); assert.deepEqual(await readdir(dir), ['in.jsonl']);
});
test('100,000 events stream in a real Node subprocess limited to 64 MiB heap', { timeout: 60000 }, async t => {
  const dir = await temporary(t), input = path.join(dir, '100k.jsonl'), output = path.join(dir, 'cleaned.jsonl');
  const handle = await open(input, 'w');
  try { for (let start = 0; start < 100000; start += 1000) await handle.writeFile(Array.from({ length: 1000 }, (_, i) => JSON.stringify(event(start + i))).join('\n') + '\n'); } finally { await handle.close(); }
  const result = await cli(['logs:process', `--input=${input}`, `--output=${output}`], { nodeArgs: ['--max-old-space-size=64'] });
  assert.equal(result.code, 0, result.stderr); assert.equal(JSON.parse(result.stdout).processed, 100000);
});
