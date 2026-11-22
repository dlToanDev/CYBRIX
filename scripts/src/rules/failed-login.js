import { burst } from '../lib/rules.js';
export function detect(events, cfg) { return burst(events, cfg, 'failed_login_burst', 'AUTH_LOGIN_FAILED'); }
