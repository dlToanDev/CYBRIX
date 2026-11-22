import { candidate } from '../lib/rules.js';
export function detect(events, cfg) {
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: cfg.timezone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const [start, end] = cfg.business_hours_local;
  return events.filter(e => cfg.event_types.includes(e.event_type)).filter(e => { const t = fmt.format(new Date(e.occurred_at)); return start <= end ? t < start || t >= end : t < start && t >= end; }).map(e => candidate('off_hours_sensitive_change', [e], cfg, String(e.actor_id ?? 'SYSTEM')));
}
