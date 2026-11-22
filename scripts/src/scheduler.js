import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import cron from 'node-cron';
import { acquireLock, LockedError } from './lib/lock.js';
import { recordRun, persistRun } from './job-history.js';
import { commandNames } from './lib/commands.js';
import { UsageError, integer } from './lib/args.js';
import { hostname } from 'node:os';
import { standalone } from './lib/standalone.js';
export function validateJobs(config) {
  if (!Array.isArray(config) || !config.length) throw new UsageError('Scheduler config must be a nonempty array');
  const names = new Set();
  for (const job of config) {
    if (!job || !/^[\w.-]{1,80}$/.test(job.name) || names.has(job.name) || !cron.validate(job.cron) || !commandNames.includes(job.command) || ['scheduler:start', 'jobs:retry'].includes(job.command) || !Array.isArray(job.args) || job.args.some(arg => typeof arg !== 'string')) throw new UsageError('Invalid or unsafe scheduler job');
    if (job.args.some(arg => arg === '--help' || arg === '--dry-run')) throw new UsageError('Scheduler jobs must execute real commands');
    if (job.timeoutMs !== undefined) integer(job.timeoutMs, 'timeoutMs', 1);
    names.add(job.name);
  }
  return config;
}
export function spawnCommand(command, args = [], { signal, runKey, spawnImpl = spawn } = {}) {
  if (!commandNames.includes(command) || command === 'scheduler:start' || command === 'jobs:retry' || !Array.isArray(args) || args.some(a => typeof a !== 'string')) throw new UsageError('Command is not allowlisted');
  return new Promise((resolve, reject) => {
    const child = spawnImpl(process.execPath, [fileURLToPath(new URL('./cli.js', import.meta.url)), command, ...args], { shell: false, stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, CG_RUN_MANAGED: '1', ...(runKey ? { CG_RUN_KEY: runKey } : {}) } });
    let killer, output = '';
    child.stdout?.on('data', chunk => { if (output.length < 1048576) output += chunk.toString(); });
    const abort = () => { child.kill('SIGTERM'); killer = setTimeout(() => child.kill('SIGKILL'), 250); killer.unref(); };
    signal?.addEventListener('abort', abort, { once: true }); if (signal?.aborted) abort();
    const cleanup = () => { clearTimeout(killer); signal?.removeEventListener('abort', abort); };
    child.once('error', error => { cleanup(); reject(error); });
    child.once('close', (code, sig) => {
      cleanup(); let result;
      try { result = JSON.parse(output.trim().split('\n').at(-1)); } catch { /* A failed process may not produce JSON. */ }
      if (code === 0 && !signal?.aborted) resolve(result ?? { processed: 1, failed: 0 });
      else { const error = new Error(signal?.aborted ? 'Job timed out' : `Child exited ${code ?? sig}`); error.runMetadata = result?.runMetadata; reject(error); }
    });
  });
}
export function startScheduler(config, { runner = (job, context) => spawnCommand(job.command, job.args, context), schedule = cron.schedule, timezone = 'Asia/Ho_Chi_Minh', historyPath, apiUrl, lockDir, timeoutMs = 600000, onError = () => {} } = {}) {
  validateJobs(config);
  const active = new Map(), tasks = []; let stopping = false;
  async function run(job) {
    if (stopping) return;
    const runKey = randomUUID(), startedAt = new Date().toISOString();
    const skip = () => persistRun({ scriptName: job.name, runKey, startedAt, finishedAt: new Date().toISOString(), status: 'SKIPPED', host: hostname(), metadata: { command: job.command, args: job.args }, processedCount: 0, failedCount: 0 }, { historyPath, apiUrl });
    if (active.has(job.name)) return skip();
    const work = (async () => {
      let release;
      try { release = await acquireLock(job.name, { lockDir, staleMs: (job.timeoutMs ?? timeoutMs) + 60000 }); }
      catch (error) { if (error instanceof LockedError) return skip(); throw error; }
      try {
        return await recordRun(async () => {
          const controller = new AbortController(); let timer;
          try {
            const timedOut = new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new Error('Job timed out')); }, job.timeoutMs ?? timeoutMs); });
            return await Promise.race([Promise.resolve().then(() => runner(job, { signal: controller.signal, runKey })), timedOut]);
          } finally { clearTimeout(timer); }
        }, { scriptName: job.name, runKey, historyPath, apiUrl, metadata: { command: job.command, args: job.args } });
      } finally { await release(); }
    })();
    active.set(job.name, work);
    try { return await work; } catch (error) { onError(error, job); return { failed: 1 }; } finally { active.delete(job.name); }
  }
  for (const job of config) tasks.push(schedule(job.cron, () => run(job).catch(error => onError(error, job)), { timezone }));
  return { run: name => { const job = config.find(j => j.name === name); if (!job) throw new UsageError('Unknown scheduler job'); return run(job); }, async stop() { stopping = true; for (const task of tasks) { task.stop(); task.destroy?.(); } await Promise.allSettled([...active.values()]); } };
}
standalone(import.meta.url, 'scheduler:start');
