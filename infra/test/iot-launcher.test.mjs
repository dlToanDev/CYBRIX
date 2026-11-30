import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:net';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const launcher = new URL('../run-iot-demo.mjs', import.meta.url).pathname;

test('occupied port reports the URL and an alternate port without requesting API credentials', async (t) => {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const port = server.address().port;
  await assert.rejects(exec(process.execPath, [launcher, `--port=${port}`]), (error) => {
    assert.equal(error.code, 1);
    assert.ok(error.stderr.includes(`Cổng ${port} đang được sử dụng`));
    assert.ok(error.stderr.includes(`http://127.0.0.1:${port}`));
    assert.ok(error.stderr.includes(`--port=${port === 65535 ? 3210 : port + 1}`));
    assert.doesNotMatch(error.stderr, /SEED_|TOKEN/);
    return true;
  });
});

test('invalid port explains the allowed range', async () => {
  await assert.rejects(exec(process.execPath, [launcher, '--port=0']), (error) => {
    assert.equal(error.code, 1);
    assert.match(error.stderr, /1 đến 65535/);
    return true;
  });
});

test('unknown option points to launcher help', async () => {
  await assert.rejects(exec(process.execPath, [launcher, '--unknown']), (error) => {
    assert.equal(error.code, 1);
    assert.match(error.stderr, /npm run demo:iot -- --help/);
    return true;
  });
});
