import { spawn } from 'node:child_process';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeFileSync, mkdirSync } from 'node:fs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '../..');

async function waitHealthy(url, maxAttempts = 30) {
  for (let i = 0; i < maxAttempts; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // wait
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server at ${url} failed to become healthy.`);
}

async function main() {
  console.log('🚀 Starting API server for load smoke test...');
  const server = spawn('node', ['-r', 'dotenv/config', 'apps/api/dist/main.js', 'dotenv_config_path=.env'], {
    cwd: rootDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      PORT: '3000',
      NODE_ENV: 'test',
    },
  });

  try {
    await waitHealthy('http://localhost:3000/api/v1/health');
    console.log('✅ API server is healthy.');

    // Login as staff
    console.log('🔑 Logging in as staff1...');
    const staffPassword = process.env.SEED_STAFF_PASSWORD || 'Demo-bbdb25876676';
    const loginRes = await fetch('http://localhost:3000/api/v1/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: 'staff1', password: staffPassword }),
    });

    if (!loginRes.ok) {
      throw new Error(`Login failed with status ${loginRes.status}: ${await loginRes.text()}`);
    }

    const setCookies = loginRes.headers.getSetCookie ? loginRes.headers.getSetCookie() : [loginRes.headers.get('set-cookie')];
    const cookieHeader = setCookies.map((c) => c.split(';')[0]).join('; ');
    console.log('✅ Logged in successfully. Cookie:', cookieHeader);

    console.log('⚡ Running Autocannon benchmark: 20 connections, 10 seconds duration...');
    const autocannon = spawn(
      'npx',
      [
        '-y',
        'autocannon',
        '-c',
        '20',
        '-d',
        '10',
        '-H',
        `Cookie: ${cookieHeader}`,
        '--json',
        'http://localhost:3000/api/v1/floor-plan',
      ],
      {
        cwd: rootDir,
      },
    );

    let output = '';
    let errOutput = '';
    autocannon.stdout.on('data', (d) => (output += d.toString()));
    autocannon.stderr.on('data', (d) => (errOutput += d.toString()));

    await new Promise((resolve, reject) => {
      autocannon.on('close', (code) => {
        if (code === 0) resolve();
        else reject(new Error(`Autocannon exited with code ${code}: ${errOutput}`));
      });
    });

    const parsed = JSON.parse(output);
    console.log('\n================ LOAD SMOKE RESULT ================');
    console.log(`Requests/sec: ${parsed.requests.average}`);
    console.log(`Latency p50:  ${parsed.latency.p50} ms`);
    console.log(`Latency p95:  ${parsed.latency.p95} ms`);
    console.log(`Latency p99:  ${parsed.latency.p99} ms`);
    console.log(`Errors:       ${parsed.errors}`);
    console.log(`Timeouts:     ${parsed.timeouts}`);
    console.log(`Non-2xx res:  ${parsed.non2xx}`);
    console.log('====================================================\n');

    mkdirSync(resolve(rootDir, 'tmp'), { recursive: true });
    writeFileSync(resolve(rootDir, 'tmp/load-smoke-autocannon.json'), JSON.stringify(parsed, null, 2));
    console.log('📁 Saved report to tmp/load-smoke-autocannon.json');
  } finally {
    console.log('🛑 Shutting down API server...');
    server.kill('SIGTERM');
  }
}

main().catch((err) => {
  console.error('Fatal error:', err);
  process.exit(1);
});
