import { open, readFile, rm, stat, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { assertOutputPath } from './atomic-write.js';
export class LockedError extends Error { constructor(name) { super(`Job is locked: ${name}`); this.name = 'LockedError'; this.exitCode = 3; } }
export async function acquireLock(name, { staleMs = 3600000, lockDir = process.env.CG_LOCK_DIR || 'tmp/locks' } = {}) {
  if (!/^[\w.-]+$/.test(name)) throw new Error('Invalid lock name');
  const file = await assertOutputPath(path.join(lockDir, `${name}.lock`));
  await mkdir(path.dirname(file), { recursive: true });
  const nonce = randomUUID();
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const handle = await open(file, 'wx', 0o600);
      try { await handle.writeFile(JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString(), nonce })); await handle.sync(); } finally { await handle.close(); }
      return async () => { try { if (JSON.parse(await readFile(file, 'utf8')).nonce === nonce) await rm(file); } catch (e) { if (e.code !== 'ENOENT') throw e; } };
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      let stale = false, before;
      try {
        before = await stat(file); const lock = JSON.parse(await readFile(file, 'utf8'));
        stale = Date.now() - Date.parse(lock.startedAt) > staleMs;
        try { process.kill(lock.pid, 0); } catch (e) { if (e.code === 'ESRCH') stale = true; }
      } catch (e) { if (e.code === 'ENOENT') continue; if (Date.now() - (before?.mtimeMs ?? Date.now()) > staleMs) stale = true; }
      if (!stale) throw new LockedError(name);
      try { const current = await stat(file); if (current.ino === before?.ino) await rm(file); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    }
  }
  throw new LockedError(name);
}
