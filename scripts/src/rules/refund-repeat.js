import { burst } from '../lib/rules.js';
export function detect(events, cfg) { return burst(events, cfg, 'refund_repeat', 'REFUND_CONFIRMED'); }
