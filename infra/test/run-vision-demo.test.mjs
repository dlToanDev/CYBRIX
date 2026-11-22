import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, copyFile, symlink, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const execute = promisify(execFile);
test('offline launcher works in a checkout without .env or credentials', async () => {
  const root = await mkdtemp(resolve(tmpdir(), 'cyberguard-no-env-'));
  try {
    await mkdir(resolve(root, 'infra'));
    await copyFile(
      new URL('../run-vision-demo.mjs', import.meta.url),
      resolve(root, 'infra/run-vision-demo.mjs'),
    );
    await symlink(resolve('services'), resolve(root, 'services'), 'dir');
    const env = { ...process.env, CG_PYTHON: 'python3' };
    delete env.CG_VISION_TOKEN;
    delete env.SEED_ADMIN_PASSWORD;
    delete env.SEED_VISION_TOKEN;
    const { stdout } = await execute(process.execPath, [resolve(root, 'infra/run-vision-demo.mjs')], {
      cwd: root,
      env,
      timeout: 20000,
    });
    const report = JSON.parse(stdout);
    assert.equal(report.mode, 'OFFLINE');
    assert.equal(report.source, 'SIMULATED');
    assert.equal(report.pipeline.processed_frames, 200);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
