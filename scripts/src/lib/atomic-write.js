import { open, mkdir, rename, rm, realpath, lstat } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { UsageError } from './args.js';
async function canonical(file) {
  const absolute = path.resolve(file);
  let exists = true;
  try { await lstat(absolute); } catch (e) { if (e.code !== 'ENOENT') throw e; exists = false; }
  if (exists) return realpath(absolute);
  if (absolute === path.dirname(absolute)) return absolute;
  return path.join(await canonical(path.dirname(absolute)), path.basename(absolute));
}
export async function assertOutputPath(file) {
  const target = await canonical(file);
  const roots = (process.env.CG_OUTPUT_ROOT ? process.env.CG_OUTPUT_ROOT.split(path.delimiter) : ['tmp', 'datasets']).filter(Boolean);
  for (const root of roots) { const resolved = await canonical(root); const relative = path.relative(resolved, target); if (relative && relative !== '..' && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative)) return target; }
  throw new UsageError('Output path is outside CG_OUTPUT_ROOT');
}
export async function syncDirectory(dir) { const handle = await open(dir, 'r'); try { await handle.sync(); } finally { await handle.close(); } }
export async function atomicWriter(file) {
  const target = await assertOutputPath(file);
  await mkdir(path.dirname(target), { recursive: true });
  await assertOutputPath(target);
  const temporary = `${target}.${randomUUID()}.tmp`;
  const handle = await open(temporary, 'wx', 0o600);
  let closed = false;
  return {
    async write(data) { await handle.writeFile(data); },
    async commit() { await handle.sync(); await handle.close(); closed = true; await assertOutputPath(target); await rename(temporary, target); await syncDirectory(path.dirname(target)); },
    async abort() { if (!closed) { await handle.close(); closed = true; } await rm(temporary, { force: true }); },
  };
}
export async function writeFileAtomic(file, data) { const writer = await atomicWriter(file); try { await writer.write(data); await writer.commit(); } catch (error) { await writer.abort(); throw error; } }
export async function writeJsonlAtomic(file, iterable) { const writer = await atomicWriter(file); try { for await (const value of iterable) await writer.write(`${JSON.stringify(value)}\n`); await writer.commit(); } catch (error) { await writer.abort(); throw error; } }
export async function appendDurable(file, data) {
  const target = await assertOutputPath(file); await mkdir(path.dirname(target), { recursive: true }); await assertOutputPath(target);
  const handle = await open(target, 'a', 0o600); try { await handle.writeFile(data); await handle.sync(); } finally { await handle.close(); }
  await syncDirectory(path.dirname(target));
}
