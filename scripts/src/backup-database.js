import { spawn } from 'node:child_process';
import { createReadStream } from 'node:fs';
import { mkdir, readdir, rm, stat, rename } from 'node:fs/promises';
import { createHash, randomUUID } from 'node:crypto';
import path from 'node:path';
import { assertOutputPath, writeFileAtomic, syncDirectory } from './lib/atomic-write.js';
import { integer, UsageError } from './lib/args.js';
import { standalone } from './lib/standalone.js';
const ownBackup = /^cyberguard-\d{8}T\d{9}Z-[0-9a-f-]{36}\.dump$/;
export async function checksum(file) { const hash = createHash('sha256'); for await (const chunk of createReadStream(file)) hash.update(chunk); return hash.digest('hex'); }
export function dumpDatabase(args, env, { spawnImpl = spawn, timeoutMs = 600000 } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawnImpl('pg_dump', args, { shell: false, env, stdio: ['ignore', 'ignore', 'ignore'] });
    let timer, killer;
    timer = setTimeout(() => { child.kill('SIGTERM'); killer = setTimeout(() => child.kill('SIGKILL'), 250); }, timeoutMs);
    const cleanup = () => { clearTimeout(timer); clearTimeout(killer); };
    child.once('error', error => { cleanup(); reject(new Error(error.code === 'ENOENT' ? 'pg_dump is not installed' : 'pg_dump could not start')); });
    child.once('close', code => { cleanup(); if (code === 0) resolve(); else reject(new Error(`pg_dump failed (${code ?? 'signal'})`)); });
  });
}
export async function backupDatabase({ outputDir = 'backups', keep = 7, dryRun = false, dump = dumpDatabase, now = new Date() } = {}) {
  keep = integer(keep, 'keep', 1, 10000);
  const dbName = process.env.PGDATABASE;
  if (!dbName || !/^[A-Za-z0-9_.-]+$/.test(dbName) || dbName.startsWith('-')) throw new UsageError('PGDATABASE must be a database name (credential URLs are not accepted)');
  const filename = `cyberguard-${now.toISOString().replaceAll('-', '').replaceAll(':', '').replace('.', '')}-${randomUUID()}.dump`;
  const file = await assertOutputPath(path.join(outputDir, filename));
  const temporary = await assertOutputPath(`${file}.tmp`);
  if (dryRun) return { processed: 0, failed: 0, simulated: false, plan: { command: 'pg_dump', format: 'custom', output: file, keep } };
  await mkdir(path.dirname(file), { recursive: true });
  try {
    await dump(['--format=custom', '--file', temporary, dbName], { ...process.env, PGHOST: process.env.PGHOST || '127.0.0.1', PGUSER: process.env.PGUSER || 'postgres', ...(process.env.PGPASSWORD ? { PGPASSWORD: process.env.PGPASSWORD } : {}) });
    const info = await stat(temporary); if (!info.isFile() || !info.size) throw new Error('pg_dump produced no backup');
    // pg_dump closes its file before exiting. Sync the contents before publication.
    const { open } = await import('node:fs/promises'); const handle = await open(temporary, 'r+'); try { await handle.sync(); } finally { await handle.close(); }
    const digest = await checksum(temporary); await rename(temporary, file); await syncDirectory(path.dirname(file));
    await writeFileAtomic(`${file}.sha256`, `${digest}  ${filename}\n`);
    const backups = [];
    for (const entry of await readdir(path.dirname(file), { withFileTypes: true })) if (entry.isFile() && ownBackup.test(entry.name)) backups.push(entry.name);
    backups.sort().reverse();
    for (const old of backups.slice(keep)) { const target = await assertOutputPath(path.join(path.dirname(file), old)); await rm(target); await rm(await assertOutputPath(`${target}.sha256`), { force: true }); }
    return { processed: 1, failed: 0, file, sha256: digest };
  } catch (error) { await rm(temporary, { force: true }); throw error; }
}
standalone(import.meta.url, 'db:backup');
