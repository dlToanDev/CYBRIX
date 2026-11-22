import { burst } from '../lib/rules.js';
export function detect(events, cfg) { return burst(events, cfg, 'access_denied_burst', 'ACCESS_DENIED'); }
