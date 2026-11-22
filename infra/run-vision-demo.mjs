import { existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { delimiter, resolve } from 'node:path';
const root = fileURLToPath(new URL('../', import.meta.url));
const envFile = resolve(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);
const pythonPath = resolve(root, 'services/image-processing');
const env = {
  ...process.env,
  PYTHONPATH: [pythonPath, process.env.PYTHONPATH].filter(Boolean).join(delimiter),
};
for (const [runtime, seed] of [
  ['CG_VISION_TOKEN', 'SEED_VISION_TOKEN'],
  ['CG_WORKER_TOKEN', 'SEED_WORKER_TOKEN'],
])
  env[runtime] ||= env[seed];
const child = spawn(
  process.env.CG_PYTHON || 'python3',
  ['-m', 'cyberguard_vision.demo', ...process.argv.slice(2)],
  { cwd: root, env, stdio: 'inherit' },
);
child.once('error', () => {
  process.stderr.write('Không khởi động được Python cho demo.\n');
  process.exitCode = 1;
});
child.once('exit', (code) => {
  process.exitCode = code ?? 1;
});
process.on('SIGINT', () => child.kill('SIGINT'));
process.on('SIGTERM', () => child.kill('SIGTERM'));
