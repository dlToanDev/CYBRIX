/** Sanitize diagnostics from producers whose secrets may be unknown to this API. */
export function redactText(value: string): string {
  let result = value
    .replace(/\b(Bearer\s+)[^\s"',;}\]]+/gi, '$1[REDACTED]')
    .replace(/([a-z][a-z0-9+.-]*:\/\/)[^\s/@]+@/gi, '$1[REDACTED]@')
    .replace(
      /((?:["']?)(?:pass(?:word)?|token|secret|authorization|cookie|csrf|api[_-]?key|access[_-]?token)[\w-]*(?:["']?)\s*[=:]\s*)(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\s&,;}\]]+)/gi,
      '$1[REDACTED]',
    );
  for (const [key, secret] of Object.entries(process.env)) {
    if (/pass(word)?|token|secret|database_url/i.test(key) && secret && secret.length >= 4) {
      result = result.split(secret).join('[REDACTED]');
    }
  }
  return result;
}
