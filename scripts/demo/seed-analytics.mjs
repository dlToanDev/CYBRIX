#!/usr/bin/env node
/** Add labeled synthetic log records to the local development database, without resetting it. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);
require('dotenv').config({ path: resolve(root, '.env') });
const { PrismaClient } = require('@prisma/client');

async function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== '--dry-run'))
    throw new Error('Usage: node scripts/demo/seed-analytics.mjs [--dry-run]');
  if (process.env.NODE_ENV === 'production') throw new Error('Demo seed is only for local development.');
  const url = new URL(process.env.DATABASE_URL ?? '');
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
    throw new Error('Demo seed requires a localhost database.');
  const input = readFileSync(resolve(root, 'datasets/synthetic/events.jsonl'), 'utf8');
  const events = input
    .split(/\r?\n/)
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line));
  if (!events.length || events.some((event) => event.source !== 'SIMULATED'))
    throw new Error('Only SIMULATED fixture events can be imported.');
  if (new Set(events.map((event) => event.event_id)).size !== events.length)
    throw new Error('Fixture event IDs must be unique.');
  const times = events.map((event) => Date.parse(event.occurred_at));
  if (times.some((time) => !Number.isFinite(time))) throw new Error('Fixture contains an invalid timestamp.');
  const now = new Date();
  const localDay = new Date(now.getTime() + 7 * 3600_000).toISOString().slice(0, 10);
  const batch = `analytics-demo-${localDay}-${createHash('sha256').update(input).digest('hex').slice(0, 8)}`;
  const shift = now.getTime() - 120_000 - Math.max(...times);
  const rows = events.map((event, i) => ({
    eventId: `${batch}:${event.event_id}`,
    eventType: event.event_type,
    severity: event.severity,
    source: 'SIMULATED',
    actorId: event.actor_id ? `demo:${event.actor_id}` : null,
    actorType: event.actor_type ?? 'SYSTEM',
    entityType: event.entity_type ?? null,
    entityId: event.entity_id ?? null,
    requestId: `${batch}:${i}`,
    occurredAt: new Date(times[i] + shift),
    metadata: {
      ...(event.metadata ?? {}),
      demoBatch: batch,
      simulated: true,
      originalEventId: event.event_id,
      originalOccurredAt: event.occurred_at,
    },
  }));
  const summary = {
    batch,
    source: 'SIMULATED',
    fixtureEvents: rows.length,
    eventTypes: new Set(rows.map((row) => row.eventType)).size,
    from: new Date(Math.min(...rows.map((row) => row.occurredAt.getTime()))).toISOString(),
    to: new Date(Math.max(...rows.map((row) => row.occurredAt.getTime()))).toISOString(),
  };
  if (args.includes('--dry-run')) {
    console.log(JSON.stringify({ mode: 'dry-run', ...summary }, null, 2));
    return;
  }
  const prisma = new PrismaClient();
  try {
    const result = await prisma.systemEvent.createMany({ data: rows, skipDuplicates: true });
    const range = await prisma.systemEvent.aggregate({
      where: { eventId: { startsWith: `${batch}:` } },
      _count: true,
      _min: { occurredAt: true },
      _max: { occurredAt: true },
    });
    console.log(
      JSON.stringify(
        {
          mode: 'insert',
          ...summary,
          inserted: result.count,
          batchTotal: range._count,
          storedFrom: range._min.occurredAt,
          storedTo: range._max.occurredAt,
        },
        null,
        2,
      ),
    );
  } finally {
    await prisma.$disconnect();
  }
}
main().catch((error) => {
  // Never log connection strings or credentials from driver errors.
  console.error(
    error instanceof Error && error.message.startsWith('Demo seed')
      ? error.message
      : 'Could not seed analytics demo; check the local database and fixture configuration.',
  );
  process.exitCode = 1;
});
