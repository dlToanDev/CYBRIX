import { hostname } from 'node:os';
import { randomUUID } from 'node:crypto';
import { appendDurable } from './lib/atomic-write.js';
import { readJsonl } from './lib/jsonl.js';
import { request } from './lib/http.js';
import { redact, createLogger } from './lib/logger.js';
import { standalone } from './lib/standalone.js';
const logger = createLogger();
export async function localHistory(historyPath = process.env.CG_HISTORY_PATH || 'tmp/job-history.jsonl') {
  const runs = new Map();
  try { for await (const { value } of readJsonl(historyPath)) if (value?.runKey && (runs.get(value.runKey)?.status === 'RUNNING' || !runs.has(value.runKey))) runs.set(value.runKey, value); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
  return [...runs.values()];
}
export async function persistRun(record, { apiUrl, historyPath = process.env.CG_HISTORY_PATH || 'tmp/job-history.jsonl', retry = { retries: 1, baseDelayMs: 50, timeoutMs: 1500 } } = {}) {
  const safe = redact(record);
  await appendDurable(historyPath, `${JSON.stringify(safe)}\n`);
  if (process.env.CG_WORKER_TOKEN) {
    try { await request(apiUrl, '/automation/runs', { method: 'POST', body: safe }, retry); }
    catch { logger.warn('Automation API unavailable; run saved in local history', { status: safe.status, runKey: safe.runKey }); }
  }
}
export async function recordRun(fn, { scriptName, runKey = randomUUID(), apiUrl, historyPath, dryRun = false, metadata = {}, retry } = {}) {
  if (dryRun) return fn();
  const previous = (await localHistory(historyPath)).find(r => r.runKey === runKey);
  if (previous && previous.status !== 'RUNNING') throw new Error('Run key already has a terminal record; use a new run key');
  const base = { scriptName, runKey, startedAt: previous?.startedAt ?? new Date().toISOString(), host: hostname(), metadata: { ...metadata }, processedCount: 0, failedCount: 0 };
  delete base.metadata.eventType; delete base.metadata.serviceUnhealthy;
  const options = { apiUrl, historyPath, retry };
  await persistRun({ ...base, status: 'RUNNING' }, options);
  try {
    const result = await fn();
    const failed = Math.max(0, Number(result?.failed ?? 0));
    await persistRun({ ...base, status: failed ? 'FAILED' : 'SUCCEEDED', finishedAt: new Date().toISOString(), processedCount: Math.max(0, Number(result?.processed ?? result?.written ?? result?.sent ?? result?.candidates ?? 0)), failedCount: failed, ...(failed ? { errorSummary: 'One or more operations failed' } : {}), metadata: { ...base.metadata, ...(result?.runMetadata ?? {}) } }, options);
    return result;
  } catch (error) {
    await persistRun({ ...base, status: 'FAILED', finishedAt: new Date().toISOString(), failedCount: 1, errorSummary: String(error.message).slice(0, 2000), metadata: { ...base.metadata, ...(error.runMetadata ?? {}) } }, options);
    throw error;
  }
}
export async function jobHistory({ apiUrl, historyPath, scriptName, status, limit = 20, all = false, retry } = {}) {
  const local = await localHistory(historyPath), merged = new Map(local.map(r => [r.runKey, r]));
  if (process.env.CG_WORKER_TOKEN) try {
    for (let page = 1; ; page++) {
      const query = new URLSearchParams({ page: String(page), limit: '100', ...(scriptName ? { scriptName } : {}) });
      const data = await request(apiUrl, `/automation/runs?${query}`, {}, retry ?? { retries: 1, baseDelayMs: 50, timeoutMs: 1500 });
      if (!Array.isArray(data.items)) throw new Error('Invalid history response');
      for (const run of data.items) { const before = merged.get(run.runKey); if (!before || before.status === 'RUNNING') merged.set(run.runKey, run); }
      if (!data.items.length || page * 100 >= data.total || (data.total === undefined && data.items.length < 100)) break;
    }
  } catch { logger.warn('Automation history API unavailable; using local history'); }
  const rows = [...merged.values()].filter(r => (!scriptName || r.scriptName === scriptName) && (!status || r.status === status)).sort((a, b) => b.startedAt.localeCompare(a.startedAt));
  return all ? rows : rows.slice(0, limit);
}
standalone(import.meta.url, 'jobs:history');
