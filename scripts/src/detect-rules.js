import { createHash } from 'node:crypto';
import { readJsonl } from './lib/jsonl.js';
import { writeFileAtomic, assertOutputPath } from './lib/atomic-write.js';
import { loadRules } from './lib/rules.js';
import { validateAnomaly } from './lib/contracts.js';
import { normalizeEvent } from './process-logs.js';
import { request } from './lib/http.js';
import { detect as failed } from './rules/failed-login.js';
import { detect as access } from './rules/access-denied.js';
import { detect as hours } from './rules/off-hours-change.js';
import { detect as seats } from './rules/seat-mismatch.js';
import { detect as refund } from './rules/refund-repeat.js';
import { standalone } from './lib/standalone.js';
const detectors = { failed_login_burst: failed, access_denied_burst: access, off_hours_sensitive_change: hours, seat_session_mismatch: seats, refund_repeat: refund };
export function detectCandidates(events, config = loadRules()) {
  const sorted = [...events].sort((a, b) => Date.parse(a.occurred_at) - Date.parse(b.occurred_at) || a.event_id.localeCompare(b.event_id));
  return Object.entries(detectors).flatMap(([id, detect]) => config[id] ? detect(sorted, { ...config[id], version: config.version }) : []);
}
export async function detectRules({ input, rulesPath, output = 'tmp/candidates.json', post = false, apiUrl, dryRun = false, retry } = {}) {
  await assertOutputPath(output);
  const events = [], seen = new Set();
  for await (const row of readJsonl(input)) {
    const result = row.error ? { ok: false } : normalizeEvent(row.value);
    if (!result.ok) throw new Error(`Invalid rule input at line ${row.line}`);
    if (!seen.has(result.value.event_id)) { seen.add(result.value.event_id); events.push(result.value); }
  }
  const candidates = detectCandidates(events, loadRules(rulesPath));
  if (post && !dryRun) for (const candidate of candidates) {
    const payload = { ...candidate, producer: 'WORKER' };
    if (!validateAnomaly(payload)) throw new Error('Candidate violates shared anomaly schema');
    const key = createHash('sha256').update(candidate.rule_id + candidate.group_key + candidate.window_start).digest('hex');
    await request(apiUrl, '/internal/anomalies', { method: 'POST', body: payload, headers: { 'Idempotency-Key': key } }, retry);
  }
  if (!dryRun) await writeFileAtomic(output, `${JSON.stringify(candidates, null, 2)}\n`);
  return { candidates: candidates.length, byRule: candidates.reduce((out, c) => { out[c.rule_id] = (out[c.rule_id] ?? 0) + 1; return out; }, {}) };
}
standalone(import.meta.url, 'rules:detect');
