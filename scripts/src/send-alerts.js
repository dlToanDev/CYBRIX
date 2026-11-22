import { createHash } from 'node:crypto';
import path from 'node:path';
import { Checkpoint } from './lib/checkpoint.js';
import { request, fetchWithRetry } from './lib/http.js';
import { assertOutputPath, writeFileAtomic } from './lib/atomic-write.js';
import { redact } from './lib/logger.js';
import { timestamp, UsageError } from './lib/args.js';
import { standalone } from './lib/standalone.js';
export async function sendAlerts({ apiUrl, since, channel = 'console', checkpointPath = 'tmp/checkpoints/alerts.json', outDir = 'tmp/outbox', dryRun = false, consoleWriter = value => process.stdout.write(`${JSON.stringify(value)}\n`), retry } = {}) {
  timestamp(since, 'since');
  if (!['console', 'webhook'].includes(channel)) throw new UsageError('channel must be console or webhook');
  const webhook = process.env.ALERT_WEBHOOK_URL;
  if (channel === 'webhook' && webhook) { let parsed; try { parsed = new URL(webhook); } catch { throw new UsageError('Invalid ALERT_WEBHOOK_URL'); } if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) throw new UsageError('Invalid ALERT_WEBHOOK_URL'); }
  await assertOutputPath(checkpointPath);
  const checkpoint = new Checkpoint(checkpointPath), saved = await checkpoint.load();
  const destination = channel === 'webhook' ? `webhook:${webhook ?? 'SIMULATED'}` : 'console';
  const destinationKey = createHash('sha256').update(destination).digest('hex');
  const buckets = saved.destinations ?? {}, seen = new Set(buckets[destinationKey] ?? []);
  let sent = 0, skippedDuplicate = 0;
  for (let page = 1; ; page++) {
    const query = new URLSearchParams({ status: 'OPEN', page: String(page), limit: '100', ...(since ? { since } : {}) });
    const data = await request(apiUrl, `/security-alerts?${query}`, {}, retry);
    if (!Array.isArray(data.items)) throw new Error('Invalid alerts response');
    for (const alert of data.items) {
      if (typeof alert.id !== 'string' || !alert.id) throw new Error('Alert has no id');
      if (seen.has(alert.id)) { skippedDuplicate++; continue; }
      const key = createHash('sha256').update(alert.id).digest('hex');
      const payload = redact({ ...alert, ...(channel === 'webhook' && !webhook ? { delivery: 'SIMULATED', note: 'Local mock outbox; no external notification sent' } : {}) });
      if (!dryRun) {
        if (channel === 'console') consoleWriter(payload);
        else if (!webhook) await writeFileAtomic(path.join(outDir, `${key}.json`), `${JSON.stringify(payload, null, 2)}\n`);
        else { const response = await fetchWithRetry(webhook, { method: 'POST', headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key }, body: JSON.stringify(payload) }, retry); await response.body?.cancel(); if (!response.ok) throw new Error(`Webhook returned HTTP ${response.status}`); }
        seen.add(alert.id); buckets[destinationKey] = [...seen]; await checkpoint.save({ destinations: buckets });
      } else seen.add(alert.id);
      sent++;
    }
    if (!data.items.length || page * 100 >= data.total || (data.total === undefined && data.items.length < 100)) break;
  }
  return { sent, processed: sent, failed: 0, skippedDuplicate, ...(channel === 'webhook' && !webhook ? { delivery: 'SIMULATED' } : {}) };
}
standalone(import.meta.url, 'alerts:send');
