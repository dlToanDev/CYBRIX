import path from 'node:path';
import { readJsonl, readCsv, csvCell } from './lib/jsonl.js';
import { atomicWriter, writeFileAtomic, assertOutputPath } from './lib/atomic-write.js';
import { validateEvent, eventTypes } from './lib/contracts.js';
import { redact } from './lib/logger.js';
import { UsageError } from './lib/args.js';
import { standalone } from './lib/standalone.js';
export const eventFields = ['event_id', 'event_type', 'occurred_at', 'actor_id', 'actor_type', 'entity_type', 'entity_id', 'request_id', 'severity', 'source', 'zone_code', 'metadata'];
export function normalizeEvent(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, reason: 'INVALID_EVENT' };
  const get = (snake, camel) => raw[snake] ?? raw[camel];
  const time = get('occurred_at', 'occurredAt');
  if (typeof time !== 'string' || !/(Z|[+-]\d\d:\d\d)$/.test(time)) return { ok: false, reason: 'NO_TIMEZONE' };
  if (!Number.isFinite(Date.parse(time))) return { ok: false, reason: 'INVALID_TIMESTAMP' };
  const type = get('event_type', 'eventType');
  if (!Object.hasOwn(eventTypes, type)) return { ok: false, reason: 'UNKNOWN_EVENT_TYPE' };
  let metadata = raw.metadata ?? {};
  if (typeof metadata === 'string') { try { metadata = metadata ? JSON.parse(metadata) : {}; } catch { return { ok: false, reason: 'INVALID_METADATA' }; } }
  const nullable = value => value === '' || value == null ? null : value;
  const value = {
    event_id: get('event_id', 'eventId'), event_type: type, occurred_at: new Date(time).toISOString(),
    actor_id: nullable(get('actor_id', 'actorId')), actor_type: nullable(get('actor_type', 'actorType')),
    entity_type: nullable(get('entity_type', 'entityType')), entity_id: nullable(get('entity_id', 'entityId')),
    request_id: nullable(get('request_id', 'requestId')), severity: raw.severity || eventTypes[type].severity,
    source: raw.source || 'API', zone_code: nullable(get('zone_code', 'zoneCode')), metadata: redact(metadata),
  };
  return validateEvent(value) ? { ok: true, value } : { ok: false, reason: 'INVALID_EVENT_SCHEMA' };
}
export async function processLogs({ input, output, format, dryRun = false }) {
  if (!input || !output) throw new UsageError('input and output are required');
  const inputFormat = format ?? (path.extname(input).toLowerCase() === '.csv' ? 'csv' : 'jsonl');
  if (!['jsonl', 'csv'].includes(inputFormat)) throw new UsageError('format must be jsonl or csv');
  await Promise.all([output, `${output}.summary.json`, `${output}.rejects.jsonl`].map(assertOutputPath));
  const csv = path.extname(output).toLowerCase() === '.csv';
  let writer, rejects;
  const stats = { processed: 0, skipped: 0, failed: 0 }, seen = new Set();
  try {
    if (!dryRun) { writer = await atomicWriter(output); rejects = await atomicWriter(`${output}.rejects.jsonl`); if (csv) await writer.write(`${eventFields.join(',')}\n`); }
    for await (const row of (inputFormat === 'csv' ? readCsv(input) : readJsonl(input))) {
      const normalized = row.error ? { ok: false, reason: 'INVALID_RECORD' } : normalizeEvent(row.value);
      if (!normalized.ok) { stats.failed++; await rejects?.write(`${JSON.stringify({ line: row.line, reason: normalized.reason })}\n`); continue; }
      const event = normalized.value;
      if (seen.has(event.event_id)) { stats.skipped++; continue; }
      seen.add(event.event_id); stats.processed++;
      await writer?.write(csv ? `${eventFields.map(key => csvCell(event[key])).join(',')}\n` : `${JSON.stringify(event)}\n`);
    }
    await rejects?.commit(); await writer?.commit();
    if (!dryRun) await writeFileAtomic(`${output}.summary.json`, `${JSON.stringify(stats, null, 2)}\n`);
    return stats;
  } catch (error) { await writer?.abort(); await rejects?.abort(); throw error; }
}
standalone(import.meta.url, 'logs:process');
