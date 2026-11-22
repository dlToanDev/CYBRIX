#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseCommandArgs, UsageError, integer, timestamp, requireToken } from './lib/args.js';
import { createLogger } from './lib/logger.js';
import { apiBase } from './lib/http.js';
import { acquireLock } from './lib/lock.js';
import { commandNames } from './lib/commands.js';
import { collectLogs } from './collect-logs.js';
import { processLogs } from './process-logs.js';
import { syncSeats } from './sync-seats.js';
import { detectRules } from './detect-rules.js';
import { generateReport } from './generate-report.js';
import { checkStatus } from './check-status.js';
import { backupDatabase } from './backup-database.js';
import { sendAlerts } from './send-alerts.js';
import { retryJobs } from './retry-jobs.js';
import { startScheduler, validateJobs } from './scheduler.js';
import { recordRun, jobHistory } from './job-history.js';
const string = (required = false, value) => ({ type: 'string', required, ...(value === undefined ? {} : { default: value }) });
const boolean = { type: 'boolean' };
const common = { help: boolean, 'dry-run': boolean, api: string(), json: boolean };
const options = {
  'logs:collect': { from: string(), to: string(), 'out-dir': string(false, 'datasets/raw'), checkpoint: string(false, 'tmp/checkpoints/collect-logs.json') },
  'logs:process': { input: string(true), output: string(true), format: string(), strict: boolean },
  'seats:sync': { input: string(true), 'batch-size': string(false, '50'), checkpoint: string() },
  'rules:detect': { input: string(true), output: string(false, 'tmp/candidates.json'), rules: string(), post: boolean },
  'report:daily': { input: string(false, 'datasets/synthetic/events.jsonl'), date: string(), output: string(false, 'tmp/daily-report.md'), format: string(false, 'markdown') },
  'health:check': { targets: string(false, 'api,db,web,vision-spool') },
  'db:backup': { 'output-dir': string(false, 'backups'), keep: string(false, '7') },
  'alerts:send': { since: string(), channel: string(false, 'console'), checkpoint: string(false, 'tmp/checkpoints/alerts.json'), 'out-dir': string(false, 'tmp/outbox') },
  'jobs:retry': { script: string(true), max: string(false, '3') },
  'scheduler:start': { config: string(false, 'scripts/scheduler.config.json') },
  'jobs:history': { limit: string(false, '20'), script: string(), status: string() },
};
const scriptNames = { 'logs:collect': 'collect-logs', 'logs:process': 'process-logs', 'seats:sync': 'sync-seats', 'rules:detect': 'detect-rules', 'report:daily': 'generate-report', 'health:check': 'check-status', 'db:backup': 'backup-database', 'alerts:send': 'send-alerts', 'jobs:retry': 'retry-jobs' };
export function help(command) {
  if (!command) return `CyberGuard JavaScript automation\nUsage: node scripts/src/cli.js <command> [flags]\n\n${commandNames.join('\n')}\n\nAll commands support --help, --dry-run, --api=URL and --json.\nExit: 0 OK; 1 runtime failure; 2 invalid arguments/missing token; 3 locked.\n`;
  return `Usage: node scripts/src/cli.js ${command} [flags]\n${Object.entries({ ...options[command], ...common }).map(([key, value]) => `  --${key}${value.type === 'string' ? '=VALUE' : ''}${value.required ? ' (required)' : ''}${value.default !== undefined ? ` (default: ${value.default})` : ''}`).join('\n')}\n`;
}
export async function main(argv = process.argv.slice(2), { stdout = process.stdout, stderr = process.stderr } = {}) {
  const logger = createLogger({ stream: stderr });
  try {
    const [command, ...args] = argv;
    if (!command || command === '--help' || command === '-h') { stdout.write(help()); return 0; }
    if (!Object.hasOwn(options, command)) throw new UsageError(`Unknown command: ${command}`);
    const opts = parseCommandArgs(args, { ...common, ...options[command] });
    if (opts.help) { stdout.write(help(command)); return 0; }
    const dryRun = !!opts['dry-run'], apiUrl = apiBase(opts.api);
    const base = { apiUrl, dryRun };
    if (command === 'logs:collect') { timestamp(opts.from, 'from', true); timestamp(opts.to, 'to', true); if (opts.from && opts.to && Date.parse(opts.from) > Date.parse(opts.to)) throw new UsageError('--from must precede --to'); requireToken('CG_WORKER_TOKEN'); }
    if (command === 'seats:sync' && !dryRun) requireToken('CG_SEATSYNC_TOKEN');
    if ((command === 'rules:detect' && opts.post && !dryRun) || command === 'alerts:send') requireToken('CG_WORKER_TOKEN');
    if (command === 'alerts:send') { timestamp(opts.since, 'since'); if (!['console', 'webhook'].includes(opts.channel)) throw new UsageError('channel must be console or webhook'); }
    if (command === 'report:daily') { timestamp(opts.date, 'date', true); if (!['markdown', 'csv'].includes(opts.format)) throw new UsageError('Report format must be markdown or csv'); }
    if (command === 'logs:process' && opts.format && !['jsonl', 'csv'].includes(opts.format)) throw new UsageError('format must be jsonl or csv');
    if (command === 'health:check' && opts.targets.split(',').some(name => !['api', 'db', 'web', 'vision-spool'].includes(name))) throw new UsageError('Unknown health target');
    const batchSize = command === 'seats:sync' ? integer(opts['batch-size'], 'batch-size', 1, 100) : undefined;
    const keep = command === 'db:backup' ? integer(opts.keep, 'keep', 1, 10000) : undefined;
    const max = command === 'jobs:retry' ? integer(opts.max, 'max', 1, 100) : undefined;
    const limit = command === 'jobs:history' ? integer(opts.limit, 'limit', 1, 10000) : undefined;
    if (opts.status && !['RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED'].includes(opts.status)) throw new UsageError('Invalid status');
    if (command === 'scheduler:start') {
      const config = validateJobs(JSON.parse(await readFile(opts.config, 'utf8')));
      if (dryRun) { stdout.write(`${JSON.stringify({ dryRun: true, timezone: 'Asia/Ho_Chi_Minh', jobs: config })}\n`); return 0; }
      const scheduler = startScheduler(config, { apiUrl, onError: error => logger.error(error.message) });
      stdout.write('Scheduler started (Asia/Ho_Chi_Minh); SIGINT waits for active jobs.\n');
      await new Promise(resolve => { const stop = () => { process.removeListener('SIGINT', stop); process.removeListener('SIGTERM', stop); scheduler.stop().then(resolve); }; process.on('SIGINT', stop); process.on('SIGTERM', stop); });
      return 0;
    }
    if (command === 'jobs:history') {
      const rows = await jobHistory({ apiUrl, scriptName: opts.script, status: opts.status, limit });
      stdout.write(opts.json ? `${JSON.stringify(rows)}\n` : `STATUS\tSCRIPT\tRUN KEY\tSTARTED AT\n${rows.map(r => `${r.status}\t${r.scriptName}\t${r.runKey}\t${r.startedAt}`).join('\n')}\n`); return 0;
    }
    const execute = {
      'logs:collect': () => collectLogs({ ...base, from: opts.from, to: opts.to, outDir: opts['out-dir'], checkpointPath: opts.checkpoint }),
      'logs:process': () => processLogs({ ...base, input: opts.input, output: opts.output, format: opts.format }),
      'seats:sync': () => syncSeats({ ...base, input: opts.input, batchSize, checkpointPath: opts.checkpoint }),
      'rules:detect': () => detectRules({ ...base, input: opts.input, output: opts.output, rulesPath: opts.rules, post: !!opts.post }),
      'report:daily': () => generateReport({ ...base, input: opts.input, date: opts.date, output: opts.output, format: opts.format }),
      'health:check': () => checkStatus({ ...base, targets: opts.targets }),
      'db:backup': () => backupDatabase({ ...base, outputDir: opts['output-dir'], keep }),
      'alerts:send': () => sendAlerts({ ...base, since: opts.since, channel: opts.channel, outDir: opts['out-dir'], checkpointPath: opts.checkpoint }),
      'jobs:retry': () => retryJobs({ ...base, script: opts.script, max }),
    }[command];
    let release;
    try {
      if (!dryRun && process.env.CG_RUN_MANAGED !== '1') release = await acquireLock(scriptNames[command]);
      const result = await (process.env.CG_RUN_MANAGED === '1' ? execute() : recordRun(execute, { ...base, scriptName: scriptNames[command], metadata: { command, args } }));
      stdout.write(`${JSON.stringify(result)}\n`);
      if (command === 'logs:process') return opts.strict && result.failed > 0 ? 1 : 0;
      return result.failed > 0 ? 1 : 0;
    } finally { await release?.(); }
  } catch (error) { logger.error(error.message); return error.exitCode ?? 1; }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) process.exitCode = await main();
