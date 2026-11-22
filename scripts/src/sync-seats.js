import { stat, realpath } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { readJsonl } from './lib/jsonl.js';
import { validateSeat } from './lib/contracts.js';
import { Checkpoint } from './lib/checkpoint.js';
import { assertOutputPath } from './lib/atomic-write.js';
import { request } from './lib/http.js';
import { integer } from './lib/args.js';
import { standalone } from './lib/standalone.js';
export async function syncSeats({ input, apiUrl, batchSize = 50, checkpointPath, dryRun = false, retry } = {}) {
  batchSize = integer(batchSize, 'batch-size', 1, 100);
  const identity = await realpath(input), info = await stat(input);
  checkpointPath ??= `tmp/checkpoints/seats-${createHash('sha256').update(identity).digest('hex').slice(0, 16)}.json`;
  await assertOutputPath(checkpointPath);
  const checkpoint = new Checkpoint(checkpointPath), saved = await checkpoint.load();
  const fingerprint = `${identity}:${info.ino}:${info.size}:${info.mtimeMs}`;
  const startLine = saved.fingerprint === fingerprint ? saved.line ?? 0 : 0;
  const stats = { sent: 0, accepted: 0, duplicate: 0, stale: 0, rejected: 0 };
  let batch = [], lastLine = startLine;
  const flush = async () => {
    if (batch.length) {
      if (dryRun) stats.sent += batch.length;
      else {
        const data = await request(apiUrl, '/internal/seat-observations', { method: 'POST', token: process.env.CG_SEATSYNC_TOKEN, body: { observations: batch } }, retry);
        if (!Array.isArray(data.results) || data.results.length !== batch.length || data.results.some((r, i) => !['accepted', 'duplicate', 'stale', 'rejected'].includes(r.status) || (r.eventId ?? r.event_id) !== batch[i].event_id)) throw new Error('Invalid seat response');
        stats.sent += batch.length; for (const result of data.results) stats[result.status]++;
      }
    }
    if (!dryRun) await checkpoint.save({ fingerprint, line: lastLine });
    batch = [];
  };
  for await (const row of readJsonl(input)) {
    if (row.line <= startLine) continue;
    lastLine = row.line;
    if (row.error || !validateSeat(row.value)) stats.rejected++;
    else batch.push(row.value);
    if (batch.length >= batchSize) await flush();
  }
  await flush(); return stats;
}
standalone(import.meta.url, 'seats:sync');
