const sensitive = /pass(word)?|token|secret|cookie|authorization|csrf|card|hash|api[_-]?key/i;
export function redactText(value) {
  let result = String(value)
    .replace(/\b(Bearer\s+)[^\s"',;}\]]+/gi, '$1[REDACTED]')
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, '$1[REDACTED]@')
    .replace(/((?:["']?)(?:pass(?:word)?|token|secret|authorization|cookie|csrf|card|hash|api[_-]?key|access[_-]?token)[\w-]*(?:["']?)\s*[=:]\s*)(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s&,;}\]]+)/gi, '$1[REDACTED]');
  for (const [key, secret] of Object.entries(process.env)) if (/pass(word)?|token|secret|database_url/i.test(key) && secret && secret.length >= 4) result = result.split(secret).join('[REDACTED]');
  return result;
}
export function redact(value) {
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sensitive.test(k) ? '[REDACTED]' : redact(v)]));
  return typeof value === 'string' ? redactText(value) : typeof value === 'bigint' ? String(value) : value;
}
export function createLogger({ json = false, stream = process.stderr } = {}) {
  return Object.fromEntries(['info', 'warn', 'error'].map(level => [level, (message, data) => {
    const entry = redact({ level, message, ...(data === undefined ? {} : { data }) });
    stream.write(json ? `${JSON.stringify(entry)}\n` : `[${level}] ${entry.message}${data === undefined ? '' : ` ${JSON.stringify(entry.data)}`}\n`);
  }]));
}
