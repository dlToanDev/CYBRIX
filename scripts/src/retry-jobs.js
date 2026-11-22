import { readFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { jobHistory, recordRun } from './job-history.js';
import { scriptCommands, commandNames } from './lib/commands.js';
import { spawnCommand } from './scheduler.js';
import { integer, UsageError } from './lib/args.js';
import { standalone } from './lib/standalone.js';
export async function retryJobs({ script, max = 3, apiUrl, historyPath, dryRun = false, runner = spawnCommand, baseDelayMs = 500, timeoutMs = 600000 } = {}) {
  max = integer(max, 'max', 1, 100);
  const history = await jobHistory({ apiUrl, historyPath, all: true });
  const original = history.find(r => r.scriptName === script && r.status === 'FAILED' && !r.metadata?.retryOf && !/-retry-\d+$/.test(r.runKey) && !history.some(retry => (retry.metadata?.retryOf === r.runKey || retry.runKey.startsWith(`${r.runKey}-retry-`)) && retry.status === 'SUCCEEDED'));
  if (!original) return { processed: 0, failed: 0, attempts: 0 };
  const prior = history.filter(r => r.metadata?.retryOf === original.runKey || r.runKey.startsWith(`${original.runKey}-retry-`));
  const previousMax = prior.reduce((m, r) => Math.max(m, Number(r.runKey.match(/-retry-(\d+)$/)?.[1] ?? 0)), 0);
  if (previousMax >= max) return { processed: 0, failed: 1, attempts: 0, reason: 'Retry limit already reached' };
  const config = JSON.parse(await readFile(new URL('../scheduler.config.json', import.meta.url), 'utf8'));
  const job = config.find(j => j.name === script);
  const command = original.metadata?.command ?? job?.command ?? scriptCommands[script] ?? script;
  const args = original.metadata?.args ?? job?.args ?? [];
  if (!commandNames.includes(command) || ['jobs:retry', 'scheduler:start'].includes(command) || !Array.isArray(args) || args.some(arg => typeof arg !== 'string')) throw new UsageError('Failed job has no safe replay command');
  if (dryRun) return { processed: 0, failed: 0, attempts: 0, plan: { originalRunKey: original.runKey, command, args, remaining: max - previousMax } };
  let attempts = 0;
  for (let n = previousMax + 1; n <= max; n++) {
    if (attempts) await delay(Math.min(30000, baseDelayMs * 2 ** (attempts - 1)));
    attempts++;
    const runKey = `${original.runKey.slice(0, 180)}-retry-${n}`;
    try {
      const result = await recordRun(async () => { const controller = new AbortController(); const timer = setTimeout(() => controller.abort(), timeoutMs); try { return await runner(command, args, { runKey, signal: controller.signal }); } finally { clearTimeout(timer); } }, { scriptName: script, runKey, apiUrl, historyPath, metadata: { command, args, retryOf: original.runKey, retryAttempt: n } });
      if (!result?.failed) return { processed: 1, failed: 0, attempts };
    } catch { /* recordRun persisted this failed attempt; continue within the bound */ }
  }
  return { processed: 0, failed: 1, attempts };
}
standalone(import.meta.url, 'jobs:retry');
