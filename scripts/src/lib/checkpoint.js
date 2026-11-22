import { readFile } from 'node:fs/promises';
import { writeFileAtomic } from './atomic-write.js';
export class Checkpoint {
  constructor(path) { this.path = path; }
  async load() { try { return JSON.parse(await readFile(this.path, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return {}; throw e; } }
  async save(value) { await writeFileAtomic(this.path, `${JSON.stringify(value)}\n`); }
}
