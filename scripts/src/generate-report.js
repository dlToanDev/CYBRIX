import { readJsonl, readCsv, csvCell } from './lib/jsonl.js';
import { writeFileAtomic, assertOutputPath } from './lib/atomic-write.js';
import { normalizeEvent } from './process-logs.js';
import { timestamp, UsageError } from './lib/args.js';
import { standalone } from './lib/standalone.js';
export function localDate(time = new Date()) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(time)); }
export async function generateReport({ input = 'datasets/synthetic/events.jsonl', date = localDate(), output = 'tmp/daily-report.md', format = 'markdown', dryRun = false } = {}) {
  timestamp(date, 'date', true); if (!/^\d{4}-\d\d-\d\d$/.test(date)) throw new UsageError('--date requires YYYY-MM-DD');
  if (!['markdown', 'csv'].includes(format)) throw new UsageError('Report format must be markdown or csv');
  await assertOutputPath(output);
  const types = {}, severities = {}, rules = {}, sessions = new Set(), seen = new Set();
  let total = 0, revenue = 0n, simulated = false, failed = 0;
  for await (const row of (input.endsWith('.csv') ? readCsv(input) : readJsonl(input))) {
    const result = row.error ? { ok: false } : normalizeEvent(row.value);
    if (!result.ok) { failed++; continue; }
    const event = result.value;
    if (localDate(event.occurred_at) !== date || seen.has(event.event_id)) continue;
    seen.add(event.event_id); total++;
    types[event.event_type] = (types[event.event_type] ?? 0) + 1; severities[event.severity] = (severities[event.severity] ?? 0) + 1;
    if (event.event_type === 'SESSION_STARTED') sessions.add(event.metadata.sessionId ?? event.entity_id ?? event.event_id);
    if (event.event_type === 'PAYMENT_CONFIRMED') {
      const amount = event.metadata.amountVnd ?? event.metadata.amount_vnd;
      if (Number.isSafeInteger(amount) && amount >= 0) revenue += BigInt(amount); else failed++;
    }
    const rule = event.metadata.rule_id ?? event.metadata.ruleId;
    if (rule) rules[rule] = (rules[rule] ?? 0) + 1;
    simulated ||= event.source === 'SIMULATED' || event.metadata.synthetic === true;
  }
  const sorted = values => Object.entries(values).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const label = simulated ? 'Dữ liệu mô phỏng (SIMULATED)' : 'Dữ liệu từ tập đầu vào; chưa xác minh nguồn thực tế';
  const rows = [['metric', 'value'], ['date_Asia/Ho_Chi_Minh', date], ['provenance', label], ['events', total], ['sessions', sessions.size], [simulated ? 'demo_revenue_vnd' : 'reported_revenue_vnd', String(revenue)], ...sorted(types).map(([k, v]) => [`event_type:${k}`, v]), ...sorted(severities).map(([k, v]) => [`severity:${k}`, v]), ...sorted(rules).map(([k, v]) => [`rule:${k}`, v])];
  const table = values => sorted(values).map(([k, v]) => `| ${String(k).replaceAll('|', '\\|').replaceAll('\n', ' ')} | ${v} |`).join('\n') || '| (không có) | 0 |';
  const content = format === 'csv' ? `${rows.map(row => row.map(csvCell).join(',')).join('\n')}\n` : `# Báo cáo CyberGuard — ${date}\n\n${label}\n\nMúi giờ: Asia/Ho_Chi_Minh. Cảnh báo chỉ là yêu cầu kiểm tra.\n\nTổng sự kiện: ${total}\nSố phiên bắt đầu: ${sessions.size}\n${simulated ? 'Doanh thu demo' : 'Doanh thu trong tập dữ liệu'}: ${revenue} VND\nDòng không hợp lệ: ${failed}\n\n## Theo loại sự kiện\n\n| Loại | Số lượng |\n| --- | ---: |\n${table(types)}\n\n## Theo severity\n\n| Severity | Số lượng |\n| --- | ---: |\n${table(severities)}\n\n## Top rule\n\n| Rule | Số lượng |\n| --- | ---: |\n${table(rules)}\n`;
  if (!dryRun) await writeFileAtomic(output, content);
  return { processed: total, failed, sessions: sessions.size, revenueVnd: String(revenue), simulated, output, ...(dryRun ? { preview: content } : {}) };
}
standalone(import.meta.url, 'report:daily');
