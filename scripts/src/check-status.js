import { connect } from 'node:net';
import { stat } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { apiBase, fetchWithRetry } from './lib/http.js';
import { UsageError } from './lib/args.js';
import { redactText } from './lib/logger.js';
import { standalone } from './lib/standalone.js';
async function httpCheck(url, signal, inspectApi = false) {
  const response = await fetchWithRetry(url, { signal }, { retries: 0, timeoutMs: 3000 });
  if (!response.ok) { await response.body?.cancel(); throw new Error(`HTTP ${response.status}`); }
  if (inspectApi) { const data = await response.json(); if (data.status !== 'ok' || data.db === 'down') throw new Error('API reports degraded or database down'); return 'API reports ok'; }
  await response.body?.cancel(); return 'HTTP reachable';
}
export function databaseEndpoint(env = process.env) {
  let database;
  if (env.DATABASE_URL && (!env.PGHOST || !env.PGPORT)) { try { database = new URL(env.DATABASE_URL); } catch { throw new UsageError('Invalid DATABASE_URL'); } }
  const host = env.PGHOST || database?.hostname || '127.0.0.1';
  const port = Number(env.PGPORT || database?.port || 5432);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new UsageError('Invalid database port');
  return { host, port };
}
function dbCheck(signal) {
  return new Promise((resolve, reject) => {
    const socket = connect({ ...databaseEndpoint(), signal });
    socket.once('connect', () => { socket.destroy(); resolve('TCP reachable; database authentication/query not checked'); });
    socket.once('error', reject);
  });
}
export async function checkStatus({ targets = ['api', 'db', 'web', 'vision-spool'], apiUrl, probes = {}, timeoutMs = 3000 } = {}) {
  if (typeof targets === 'string') targets = targets.split(',');
  if (!targets.length || targets.some(name => !['api', 'db', 'web', 'vision-spool'].includes(name))) throw new UsageError('Unknown health target');
  const handlers = {
    api: signal => httpCheck(`${apiBase(apiUrl)}/health`, signal, true),
    db: dbCheck,
    web: signal => httpCheck(process.env.CG_WEB_URL || 'http://localhost:5173', signal),
    'vision-spool': async () => { const info = await stat(process.env.CG_VISION_SPOOL || 'tmp/vision-spool'); if (!info.isDirectory()) throw new Error('Spool is not a directory'); return 'Directory exists; producer freshness not checked'; },
    ...probes,
  };
  const settled = await Promise.allSettled(targets.map(async name => {
    const start = performance.now(), controller = new AbortController(); let timer;
    try {
      const timedOut = new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new Error('Health check timeout')); }, timeoutMs); });
      const detail = await Promise.race([Promise.resolve().then(() => handlers[name](controller.signal)), timedOut]);
      return { name, ok: true, latencyMs: Math.round(performance.now() - start), detail: redactText(detail ?? 'OK') };
    } catch (error) { return { name, ok: false, latencyMs: Math.round(performance.now() - start), detail: redactText(error.message) }; }
    finally { clearTimeout(timer); }
  }));
  const results = settled.map((r, i) => r.status === 'fulfilled' ? r.value : { name: targets[i], ok: false, latencyMs: timeoutMs, detail: 'Probe failed' });
  const failed = results.filter(r => !r.ok).length;
  return { checkedAt: new Date().toISOString(), results, processed: results.length, failed, ...(failed ? { runMetadata: { eventType: 'SERVICE_UNHEALTHY', results } } : {}) };
}
standalone(import.meta.url, 'health:check');
