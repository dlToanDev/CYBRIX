import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
export { writeJsonlAtomic } from './atomic-write.js';
export async function* readJsonl(file) {
  const stream = createReadStream(file, { encoding: 'utf8' });
  const lines = createInterface({ input: stream, crlfDelay: Infinity });
  // Forward stream errors to the async iterator (including ENOENT).
  stream.on('error', () => lines.close());
  let failure; stream.on('error', error => { failure = error; });
  let line = 0;
  try { for await (const raw of lines) { line++; if (!raw.trim()) continue; try { const value = JSON.parse(raw); if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Expected object'); yield { line, value }; } catch (e) { yield { line, error: e.message }; } } if (failure) throw failure; }
  finally { lines.close(); stream.destroy(); }
}
export function csvCell(value) { const str = value == null ? '' : typeof value === 'object' ? JSON.stringify(value) : String(value); return /[",\r\n]/.test(str) ? `"${str.replaceAll('"', '""')}"` : str; }
export async function* readCsv(file) {
  const stream = createReadStream(file, { encoding: 'utf8' });
  let state = 'start', field = '', row = [], headers, line = 1, startLine = 1, invalid = false, skipLf = false;
  function finish() {
    row.push(field); field = ''; state = 'start';
    const values = row; row = [];
    if (!headers) { headers = values.map((v, i) => i === 0 ? v.replace(/^\uFEFF/, '') : v); return; }
    if (values.length === 1 && values[0] === '') return;
    if (invalid || values.length !== headers.length) { invalid = false; return { line: startLine, error: 'INVALID_CSV' }; }
    return { line: startLine, value: Object.fromEntries(headers.map((key, i) => [key, values[i]])) };
  }
  for await (const chunk of stream) for (const char of chunk) {
    if (skipLf) { skipLf = false; if (char === '\n') continue; }
    if (state === 'quoted') { if (char === '"') state = 'closed'; else { field += char; if (char === '\n') line++; } continue; }
    if (state === 'closed' && char === '"') { field += '"'; state = 'quoted'; continue; }
    if (char === '\n' || char === '\r') { const record = finish(); if (record) yield record; line++; startLine = line; if (char === '\r') skipLf = true; continue; }
    if (char === ',') { row.push(field); field = ''; state = 'start'; continue; }
    if (char === '"' && state === 'start') { state = 'quoted'; continue; }
    if (state === 'closed' || char === '"') invalid = true;
    field += char; state = 'plain';
  }
  if (state === 'quoted') yield { line: startLine, error: 'UNTERMINATED_CSV_QUOTE' };
  else if (field || row.length || state !== 'start') { const record = finish(); if (record) yield record; }
}
