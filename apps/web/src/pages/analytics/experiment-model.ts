export const LEVELS = ['INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const;
export type Severity = (typeof LEVELS)[number];

export interface ExperimentEvent {
  id: string;
  at: string;
  type: string;
  severity: Severity;
  label: 'normal' | 'anomaly';
  scenario: string;
  scenarioType: string;
  group?: string;
}

export interface Metrics {
  tp: number;
  fp: number;
  fn: number;
  precision: number | null;
  recall: number;
  f1: number;
  candidates: number;
  duplicate_detections: number;
  scenarios?: number;
}

export interface ExperimentData {
  schemaVersion: number;
  generatedAt: string;
  source: 'SIMULATED';
  datasetHash: string;
  timezone: string;
  events: ExperimentEvent[];
  rules: {
    version: string;
    failed_login_burst: { threshold: number; window_seconds: number; cooldown_seconds: number };
  };
  baseline: { unit: 'scenario'; overall: Metrics; perRule: Record<string, Metrics> };
  isolationForest: {
    unit: 'event';
    evaluation: 'in_sample';
    matrix: [[number, number], [number, number]];
    precision: number;
    recall: number;
    f1: number;
    features: string[];
    trees: number;
    contamination: number;
    randomState: number;
  };
}

export const RULE_NAMES: Record<string, string> = {
  failed_login_burst: 'Đăng nhập sai',
  access_denied_burst: 'Từ chối truy cập',
  off_hours_sensitive_change: 'Thay đổi ngoài giờ',
  seat_session_mismatch: 'Lệch ghế / phiên',
  refund_repeat: 'Hoàn tiền lặp',
};

export const EVENT_NAMES: Record<string, string> = {
  AUTH_LOGIN_FAILED: 'Đăng nhập thất bại',
  AUTH_LOGIN_SUCCESS: 'Đăng nhập thành công',
  AUTH_LOGOUT: 'Đăng xuất',
  ACCESS_DENIED: 'Từ chối truy cập',
  SESSION_STARTED: 'Mở phiên',
  SESSION_ENDED: 'Kết thúc phiên',
  TOP_UP_CONFIRMED: 'Nạp tiền',
  PAYMENT_CONFIRMED: 'Thanh toán',
  REFUND_CONFIRMED: 'Hoàn tiền',
  PRICE_CHANGED: 'Thay đổi giá',
  ROLE_CHANGED: 'Thay đổi quyền',
  SEAT_OCCUPANCY_CHANGED: 'Quan sát ghế',
  SEAT_OCCUPIED_NO_SESSION: 'Ghế có người, chưa có phiên',
};

const localFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
});

export function localTime(at: string): { day: string; hour: number } {
  const parts = Object.fromEntries(
    localFormatter.formatToParts(new Date(at)).map((part) => [part.type, part.value]),
  );
  return { day: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) };
}

export function dateBounds(events: ExperimentEvent[]) {
  const days = events.map((event) => localTime(event.at).day).sort();
  return { from: days[0] ?? '', to: days.at(-1) ?? '' };
}

export const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
export const percent = (value: number | null) =>
  value === null ? '—' : `${(value * 100).toLocaleString('vi-VN', { maximumFractionDigits: 2 })}%`;

export interface ExperimentFilters {
  from: string;
  to: string;
  severity: string;
  eventType: string;
}

export function summarizeEvents(events: ExperimentEvent[], filter: ExperimentFilters) {
  const bounds = dateBounds(events);
  const from = filter.from || bounds.from;
  const to = filter.to || bounds.to;
  const rows = events
    .map((event) => ({ event, ...localTime(event.at) }))
    .filter(
      ({ event, day }) =>
        day >= from &&
        day <= to &&
        (!filter.severity || event.severity === filter.severity) &&
        (!filter.eventType || event.type === filter.eventType),
    );
  const days = new Map<string, { day: string; count: number; anomaly: number; hours: number[] }>();
  // Date validation happens in the page. Cap generation defensively for malformed callers.
  for (
    let at = Date.parse(`${from}T00:00:00Z`), end = Date.parse(`${to}T00:00:00Z`);
    at <= end && days.size < 31;
    at += 86_400_000
  ) {
    const day = new Date(at).toISOString().slice(0, 10);
    days.set(day, { day, count: 0, anomaly: 0, hours: Array.from({ length: 24 }, () => 0) });
  }
  const levels = Object.fromEntries(LEVELS.map((level) => [level, 0])) as Record<Severity, number>;
  const types = new Map<string, number>();
  for (const { event, day, hour } of rows) {
    const row = days.get(day);
    if (row) {
      row.count += 1;
      row.anomaly += Number(event.label === 'anomaly');
      row.hours[hour] += 1;
    }
    levels[event.severity] += 1;
    types.set(event.type, (types.get(event.type) ?? 0) + 1);
  }
  return {
    count: rows.length,
    anomalies: rows.filter(({ event }) => event.label === 'anomaly').length,
    daily: [...days.values()],
    severity: LEVELS.map((name) => ({ name, count: levels[name] })),
    types: [...types]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ name, count })),
  };
}

/** Browser demonstration of the existing failed-login rule, including its inclusive window and cooldown.
 * Runs on the full synthetic dataset; it does not create alerts or change production rule settings.
 */
export function simulateLoginRule(
  events: ExperimentEvent[],
  threshold: number,
  windowSeconds: number,
  cooldownSeconds: number,
) {
  const targets = new Set(
    events
      .filter((e) => e.label === 'anomaly' && e.scenarioType === 'brute_force_login')
      .map((e) => e.scenario),
  );
  const groups = new Map<string, { events: ExperimentEvent[]; until: number }>();
  const hits = new Map<string, number>();
  const candidates: { at: string; events: number; match: boolean }[] = [];
  let fp = 0;
  const sorted = [...events].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id.localeCompare(b.id));
  for (const event of sorted) {
    if (event.type !== 'AUTH_LOGIN_FAILED' || !event.group) continue;
    const group = groups.get(event.group) ?? { events: [], until: -Infinity };
    groups.set(event.group, group);
    const now = Date.parse(event.at);
    if (now < group.until) continue;
    group.events = group.events.filter((e) => now - Date.parse(e.at) <= windowSeconds * 1000);
    group.events.push(event);
    if (group.events.length < threshold) continue;
    const matched = new Set(
      group.events
        .filter((e) => e.label === 'anomaly' && e.scenarioType === 'brute_force_login')
        .map((e) => e.scenario),
    );
    for (const scenario of matched) hits.set(scenario, (hits.get(scenario) ?? 0) + 1);
    if (!matched.size) fp += 1;
    candidates.push({ at: event.at, events: group.events.length, match: matched.size > 0 });
    group.events = [];
    group.until = now + cooldownSeconds * 1000;
  }
  const tp = hits.size;
  const fn = targets.size - tp;
  const precision = tp + fp ? tp / (tp + fp) : null;
  const recall = targets.size ? tp / targets.size : 0;
  const f1 =
    precision !== null && precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;
  return { tp, fp, fn, precision, recall, f1, candidates, scenarios: targets.size };
}
