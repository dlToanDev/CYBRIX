import { setTimeout as delay } from 'node:timers/promises';
import { UsageError } from './args.js';
export function apiBase(value = process.env.CG_API_URL || 'http://localhost:3000') {
  let u; try { u = new URL(value); } catch { throw new UsageError('Invalid API URL'); }
  if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password || u.search || u.hash) throw new UsageError('Invalid API URL');
  return `${u.origin}${u.pathname.replace(/\/$/, '').replace(/\/api\/v1$/, '')}/api/v1`;
}
export async function fetchWithRetry(url, init = {}, { retries = 3, baseDelayMs = 500, timeoutMs = 10000, maxDelayMs = 30000 } = {}) {
  for (let attempt = 0; ; attempt++) {
    let response, retryMs;
    try {
      const signal = init.signal ? AbortSignal.any([init.signal, AbortSignal.timeout(timeoutMs)]) : AbortSignal.timeout(timeoutMs);
      response = await fetch(url, { ...init, signal, redirect: 'error' });
      if (response.status !== 429 && response.status < 500) return response;
      const after = response.headers.get('retry-after');
      if (after) retryMs = /^\d+(\.\d+)?$/.test(after) ? Number(after) * 1000 : Math.max(0, Date.parse(after) - Date.now());
      if (attempt >= retries) return response;
      await response.body?.cancel();
    } catch (error) { if (attempt >= retries || init.signal?.aborted) throw error; }
    await delay(Math.min(maxDelayMs, Number.isFinite(retryMs) ? retryMs : baseDelayMs * 2 ** attempt), undefined, { signal: init.signal });
  }
}
export async function request(apiUrl, path, { token = process.env.CG_WORKER_TOKEN, body, headers, ...init } = {}, retry) {
  const response = await fetchWithRetry(`${apiBase(apiUrl)}${path}`, { ...init, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers }, ...(body === undefined ? {} : { body: JSON.stringify(body) }) }, retry);
  if (!response.ok) throw new Error(`API ${path.split('?')[0]} returned HTTP ${response.status}`);
  return response.status === 204 ? null : response.json();
}
