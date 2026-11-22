import { open } from 'node:fs/promises';
import path from 'node:path';
import { readJsonl } from './lib/jsonl.js';
import { assertOutputPath, appendDurable } from './lib/atomic-write.js';
import { Checkpoint } from './lib/checkpoint.js';
import { request } from './lib/http.js';
import { timestamp } from './lib/args.js';
import { standalone } from './lib/standalone.js';
// A crash can leave a torn final record. Preserve complete records and replay the uncheckpointed page.
export async function recoverJsonl(file, dryRun = false) {
  let handle;
  try { handle = await open(file, dryRun ? 'r' : 'r+'); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
  try {
    const { size } = await handle.stat(); if (!size) return;
    let end = size, parts = [];
    while (end > 0) {
      const start = Math.max(0, end - 65536), buffer = Buffer.alloc(end - start);
      await handle.read(buffer, 0, buffer.length, start);
      const newline = buffer.lastIndexOf(10);
      if (newline === buffer.length - 1 && end === size) return;
      parts.unshift(buffer.subarray(newline + 1));
      if (newline >= 0 || start === 0) {
        const tail = Buffer.concat(parts).toString('utf8'); let complete = false;
        try { JSON.parse(tail); complete = true; } catch { /* torn JSON */ }
        if (!dryRun) { if (complete) await handle.write(Buffer.from('\n'), 0, 1, size); else await handle.truncate(start + newline + 1); await handle.sync(); }
        return;
      }
      end = start;
    }
  } finally { await handle.close(); }
}
export async function collectLogs({ apiUrl, from, to, outDir = 'datasets/raw', checkpointPath = 'tmp/checkpoints/collect-logs.json', dryRun = false, retry, afterFlush } = {}) {
  timestamp(from, 'from', true); timestamp(to, 'to', true);
  if (from && to && Date.parse(from) > Date.parse(to)) throw new Error('from must precede to');
  await assertOutputPath(path.join(outDir, 'events-00000000.jsonl')); await assertOutputPath(checkpointPath);
  const checkpoint = new Checkpoint(checkpointPath), saved = await checkpoint.load();
  const queryKey = JSON.stringify({ from, to });
  let cursor = saved.queryKey && saved.queryKey !== queryKey ? undefined : saved.cursor;
  const stats = { pages: 0, written: 0, skippedDuplicate: 0 }, daily = new Map(), visited = new Set();
  while (true) {
    const query = new URLSearchParams({ limit: '500', ...(cursor ? { cursor } : {}), ...(from ? { from } : {}), ...(to ? { to } : {}) });
    const page = await request(apiUrl, `/events?${query}`, {}, retry);
    if (!Array.isArray(page.items)) throw new Error('Invalid events response');
    stats.pages++;
    const pending = new Map();
    for (const event of page.items) {
      const id = event.event_id ?? event.eventId, time = event.occurred_at ?? event.occurredAt;
      if (!id || !Number.isFinite(Date.parse(time))) throw new Error('Invalid event identity/time');
      const file = path.join(outDir, `events-${new Date(time).toISOString().slice(0, 10).replaceAll('-', '')}.jsonl`);
      if (!daily.has(file)) {
        await assertOutputPath(file); await recoverJsonl(file, dryRun);
        const ids = new Set();
        try { for await (const row of readJsonl(file)) { if (row.error) { if (dryRun) continue; throw new Error('Corrupt collected event file'); } ids.add(row.value.event_id ?? row.value.eventId); } } catch (e) { if (e.code !== 'ENOENT') throw e; }
        daily.set(file, ids);
      }
      const ids = daily.get(file);
      if (ids.has(id)) { stats.skippedDuplicate++; continue; }
      ids.add(id); stats.written++;
      pending.set(file, (pending.get(file) ?? '') + `${JSON.stringify(event)}\n`);
    }
    if (!dryRun) {
      for (const [file, data] of pending) await appendDurable(file, data);
      await afterFlush?.();
      // API uses null on the last page. Revisit its input cursor, deduplicating durable output.
      await checkpoint.save({ cursor: page.nextCursor ?? cursor ?? null, queryKey });
    }
    if (!page.nextCursor) break;
    if (visited.has(page.nextCursor) || page.nextCursor === cursor) throw new Error('Repeated API cursor');
    visited.add(page.nextCursor); cursor = page.nextCursor;
  }
  return stats;
}
standalone(import.meta.url, 'logs:collect');
