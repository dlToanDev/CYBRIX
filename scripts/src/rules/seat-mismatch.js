import { candidate } from '../lib/rules.js';
export function detect(events, cfg) {
  const last = new Map(), out = [];
  for (const event of events) {
    if (!['SEAT_OCCUPIED_NO_SESSION', 'SEAT_EMPTY_WITH_SESSION'].includes(event.event_type)) continue;
    const duration = Number(event.metadata?.duration_seconds ?? event.metadata?.durationSeconds ?? 0);
    if (!Number.isFinite(duration) || duration < cfg.min_duration_seconds) continue;
    const key = String(event.entity_id ?? event.metadata?.seatCode ?? event.metadata?.seat_id ?? 'unknown');
    const now = Date.parse(event.occurred_at);
    if (now < (last.get(key) ?? -Infinity)) continue;
    out.push(candidate('seat_session_mismatch', [event], cfg, key, duration / cfg.min_duration_seconds));
    last.set(key, now + (cfg.cooldown_seconds ?? cfg.min_duration_seconds) * 1000);
  }
  return out;
}
