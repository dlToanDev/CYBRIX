import { parseArgs } from 'node:util';
export class UsageError extends Error { constructor(message) { super(message); this.name = 'UsageError'; this.exitCode = 2; } }
export function parseCommandArgs(argv, spec = {}) {
  let values;
  try { ({ values } = parseArgs({ args: argv, options: Object.fromEntries(Object.entries(spec).map(([k, v]) => [k, { type: v.type, ...(v.default !== undefined ? { default: v.default } : {}) }])), strict: true, allowPositionals: false })); }
  catch (error) { throw new UsageError(error.message); }
  if (!values.help) for (const [k, v] of Object.entries(spec)) if (v.required && !values[k]) throw new UsageError(`Missing --${k}`);
  return values;
}
export function integer(value, name, min = 1, max = 2147483647) { const n = Number(value); if (!Number.isSafeInteger(n) || n < min || n > max) throw new UsageError(`--${name} must be an integer ${min}..${max}`); return n; }
export function timestamp(value, name, dateOnly = false) {
  if (value === undefined) return;
  if (!(dateOnly && /^\d{4}-\d{2}-\d{2}$/.test(value)) && !/^\d{4}-\d\d-\d\dT.+(Z|[+-]\d\d:\d\d)$/.test(value)) throw new UsageError(`--${name} requires an ISO timestamp with timezone${dateOnly ? ' or YYYY-MM-DD' : ''}`);
  if (!Number.isFinite(Date.parse(value))) throw new UsageError(`Invalid --${name}`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(value) && new Date(value).toISOString().slice(0, 10) !== value) throw new UsageError(`Invalid --${name}`);
  return value;
}
export function requireToken(name) { const token = process.env[name]; if (!token?.trim()) throw new UsageError(`Missing ${name}`); return token; }
