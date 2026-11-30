import { redactText } from './redact-text';
const SENSITIVE = /pass(word)?|token|secret|cookie|authorization|csrf|card|hash|citizen.?id|national.?id|cccd/i;

/** Che giá trị của các key nhạy cảm (đệ quy, không mutate input). Date → ISO string. */
export function redact(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(redact);
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE.test(k) ? '[REDACTED]' : redact(v);
    }
    return out;
  }
  return typeof value === 'string' ? redactText(value) : value;
}
