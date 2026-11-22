import { readFileSync } from 'node:fs';
import { loadContract } from './contracts.js';
export function loadRules(file) { return file ? JSON.parse(readFileSync(file, 'utf8')) : loadContract('rules.json'); }
export function groupValue(event, key) {
  if (key === 'actor_or_username') return event.actor_id ?? event.metadata?.username ?? 'anonymous';
  if (key === 'ip') return event.metadata?.ip ?? event.ip ?? 'unknown';
  return event[key] ?? event.metadata?.[key] ?? 'unknown';
}
export function candidate(ruleId, events, cfg, groupKey, score = 1) {
  const simulated = events.some(e => e.source === 'SIMULATED' || e.source === 'SYNTHETIC' || e.metadata?.source === 'SIMULATED' || e.metadata?.synthetic === true);
  return { rule_id: ruleId, rule_version: cfg.version ?? '1.0.0', group_key: groupKey, window_start: events[0].occurred_at, window_end: events.at(-1).occurred_at, source_event_ids: events.map(e => e.event_id), score, severity: cfg.severity, summary: `${simulated ? '[SIMULATED] ' : ''}${ruleId}: ${events.length} event(s); cần kiểm tra` };
}
export function burst(events, cfg, ruleId, eventType) {
  const groups = new Map(), candidates = [];
  for (const event of events) {
    if (event.event_type !== eventType) continue;
    const key = (cfg.group_by ?? ['actor_id']).map(field => String(groupValue(event, field))).join('|');
    let group = groups.get(key); if (!group) { group = { window: [], cooldownUntil: -Infinity }; groups.set(key, group); }
    const now = Date.parse(event.occurred_at);
    if (now < group.cooldownUntil) continue;
    group.window = group.window.filter(e => now - Date.parse(e.occurred_at) <= cfg.window_seconds * 1000);
    group.window.push(event);
    if (group.window.length >= cfg.threshold) {
      candidates.push(candidate(ruleId, group.window, cfg, key, group.window.length / cfg.threshold));
      group.cooldownUntil = now + (cfg.cooldown_seconds ?? cfg.window_seconds) * 1000;
      group.window = [];
    }
  }
  return candidates;
}
