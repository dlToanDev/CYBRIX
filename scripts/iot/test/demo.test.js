import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { SensorEngine, DEVICE_ID, makeObservation } from '../engine.js';
import { startDemo } from '../server.js';
import { ApiPublisher } from '../publisher.js';

const reading = (id, distance, seat = 'S-08') => ({
  device_id: DEVICE_ID,
  reading_id: id,
  seat_id: seat,
  distance_cm: distance,
});
const seat = (engine) => engine.snapshot().find((s) => s.code === 'S-08');
async function directory(t) {
  await mkdir(resolve('tmp'), { recursive: true });
  const dir = await mkdtemp(resolve('tmp/iot-test-'));
  const previous = process.env.CG_OUTPUT_ROOT;
  process.env.CG_OUTPUT_ROOT = dir;
  t.after(async () => {
    if (previous === undefined) delete process.env.CG_OUTPUT_ROOT;
    else process.env.CG_OUTPUT_ROOT = previous;
    await rm(dir, { recursive: true, force: true });
  });
  return dir;
}

async function mock(t, handler) {
  const server = createServer(handler);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  });
  return `http://127.0.0.1:${server.address().port}`;
}

test('three stable samples, hysteresis and noise never turn an absent signal into EMPTY', () => {
  let now = 0;
  const engine = new SensorEngine({ now: () => now });
  engine.ingest(reading('a', 40));
  engine.ingest(reading('b', 40));
  assert.equal(seat(engine).occupancy, 'UNKNOWN');
  engine.ingest(reading('c', 40));
  assert.equal(seat(engine).occupancy, 'OCCUPIED');
  const since = seat(engine).stateSince;
  for (let i = 0; i < 10; i++) {
    now += 100;
    engine.ingest(reading(`noise${i}`, i % 2 ? 150 : 40));
  }
  assert.equal(seat(engine).occupancy, 'OCCUPIED');
  assert.equal(seat(engine).stateSince, since);
  for (let i = 0; i < 3; i++) engine.ingest(reading(`deadband${i}`, 85));
  assert.equal(seat(engine).occupancy, 'OCCUPIED');
  now += 5000;
  assert.equal(seat(engine).occupancy, 'UNKNOWN');
  for (let i = 0; i < 3; i++) engine.ingest(reading(`empty${i}`, 150));
  assert.equal(seat(engine).occupancy, 'EMPTY');
  engine.ingest(reading('broken', null));
  assert.equal(seat(engine).occupancy, 'UNKNOWN');
});
test('input validation, duplicate IDs and safe replay do not advance stability', () => {
  const engine = new SensorEngine();
  const first = reading('same', 40);
  engine.ingest(first);
  assert.deepEqual(
    engine.ingest({ distance_cm: 40, seat_id: 'S-08', reading_id: 'same', device_id: DEVICE_ID }),
    { duplicate: true },
  );
  assert.equal(seat(engine).samples, 1);
  assert.throws(() => engine.ingest(reading('same', 150)), /READING_ID_REUSED/);
  for (const invalid of [
    reading('x', -1),
    reading('x', NaN),
    reading('x', true),
    reading('x', 401),
    reading('x', 40, 'S-99'),
    { ...first, token: 'secret' },
  ])
    assert.throws(() => engine.ingest(invalid), /INVALID_READING/);
  const event = makeObservation(seat(engine), Date.now(), 1, 'boot');
  assert.equal(event.source, 'SIMULATED');
  assert.equal(event.camera_id, 'cam-iot-demo');
});
test('recovery after a gap resets the consecutive-sample window', () => {
  let now = 0;
  const engine = new SensorEngine({ now: () => now });
  engine.ingest(reading('a', 40));
  engine.ingest(reading('b', 40));
  now = 6000;
  engine.ingest(reading('c', 40));
  assert.equal(seat(engine).occupancy, 'UNKNOWN');
  assert.equal(seat(engine).samples, 1);
});
test('local preview runs offline, validates controls and rejects cross-origin or unpaired writes', async (t) => {
  let now = Date.now();
  const demo = await startDemo({ port: 0, now: () => now, autoTick: false });
  t.after(() => demo.stop());
  const boot = await (await fetch(demo.url + '/api/bootstrap')).json();
  const post = (payload, key = boot.key, extra = {}) =>
    fetch(demo.url + '/api/control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-IoT-Demo-Key': key, ...extra },
      body: JSON.stringify(payload),
    });
  assert.equal((await fetch(demo.url)).status, 200);
  assert.equal((await post({ action: 'distance', seat: 'S-08', value: 40 }, 'wrong')).status, 403);
  assert.equal(
    (await post({ action: 'connection', value: false }, boot.key, { Origin: 'https://unrelated.example' }))
      .status,
    403,
  );
  assert.equal((await post({ action: 'distance', seat: 'S-08', value: -1 })).status, 422);
  await post({ action: 'distance', seat: 'S-08', value: 40 });
  now += 1000;
  await demo.tick();
  now += 1000;
  await demo.tick();
  assert.equal(demo.state().seats[0].occupancy, 'OCCUPIED');
  assert.equal(demo.state().mode, 'OFFLINE');
  assert.equal(demo.state().api.accepted, 0);
  assert.ok(demo.state().history.every((e) => e.source === 'SIMULATED'));
  await post({ action: 'connection', value: false });
  const history = demo.state().history.length;
  now += 6000;
  await demo.tick();
  assert.equal(demo.state().seats[0].occupancy, 'UNKNOWN');
  assert.equal(demo.state().history.length, history);
  assert.equal((await fetch(demo.url + '/wokwi/diagram.json')).status, 200);
});
test('external ESP32 readings use the same adapter and become UNKNOWN on a per-sensor timeout', async (t) => {
  let now = Date.now();
  const demo = await startDemo({ port: 0, now: () => now, autoTick: false });
  t.after(() => demo.stop());
  const { key } = await (await fetch(demo.url + '/api/bootstrap')).json();
  const post = (path, body) =>
    fetch(demo.url + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-IoT-Demo-Key': key },
      body: JSON.stringify(body),
    });
  assert.equal((await post('/api/reading', reading('before', 40))).status, 409);
  await post('/api/control', { action: 'source', value: 'wokwi' });
  for (let i = 0; i < 3; i++) {
    now += 1000;
    assert.equal((await post('/api/reading', reading(`external${i}`, 40))).status, 202);
  }
  await demo.tick();
  assert.equal(demo.state().seats[0].occupancy, 'OCCUPIED');
  now += 5000;
  await demo.tick();
  assert.equal(demo.state().seats[0].occupancy, 'UNKNOWN');
});
test('live transport persists before sending and replays the same event IDs after a partial acknowledgement', async (t) => {
  const dir = await directory(t),
    spool = join(dir, 'outbox.json');
  const events = ['S-08', 'S-09'].map((code, i) =>
    makeObservation({ code, occupancy: 'OCCUPIED' }, Date.now(), i, 'test'),
  );
  let malformed = true,
    seen = [];
  const api = await mock(t, async (req, res) => {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    const payload = JSON.parse(raw);
    seen.push(...payload.observations.map((e) => e.event_id));
    assert.equal(req.headers.authorization, 'Bearer PRIVATE_TEST_TOKEN');
    const stored = JSON.parse(await readFile(spool, 'utf8'));
    assert.ok(stored.length >= payload.observations.length);
    res.setHeader('Content-Type', 'application/json');
    res.end(
      JSON.stringify({
        results: malformed
          ? []
          : payload.observations.map((e) => ({ eventId: e.event_id, status: 'duplicate' })),
      }),
    );
  });
  const publisher = new ApiPublisher({ apiUrl: api, spool });
  publisher.token = 'PRIVATE_TEST_TOKEN';
  assert.equal(await publisher.publish(events), false);
  assert.equal(publisher.queue.length, 2);
  malformed = false;
  assert.equal(await publisher.publish([]), true);
  assert.equal(publisher.queue.length, 0);
  assert.equal(publisher.snapshot().duplicate, 2);
  assert.deepEqual(seen, [...events.map((e) => e.event_id), ...events.map((e) => e.event_id)]);
  await assert.rejects(publisher.publish([{ ...events[0], source: 'CAMERA' }]), /INVALID_OBSERVATION/);
});
test('Wokwi bundle has two sensors and firmware pins match the wired circuit; no API credentials', async () => {
  const diagram = JSON.parse(await readFile(new URL('../wokwi/diagram.json', import.meta.url), 'utf8'));
  const firmware = await readFile(new URL('../wokwi/sketch.ino', import.meta.url), 'utf8');
  assert.equal(diagram.parts.filter((p) => p.type === 'wokwi-hc-sr04').length, 2);
  assert.equal(new Set(diagram.parts.map((p) => p.id)).size, diagram.parts.length);
  for (const pin of [18, 19, 22, 23]) assert.ok(diagram.connections.some((c) => c[0] === `esp:${pin}`));
  assert.ok(firmware.includes('const int TRIG[] = {18, 22}'));
  assert.ok(firmware.includes('const int ECHO[] = {19, 23}'));
  assert.ok(firmware.includes('const char* DEMO_KEY = ""'));
  assert.ok(!firmware.includes('cgs_'));
});

test('virtual sensors continue sampling while a live API delivery is waiting', async (t) => {
  let now = Date.now(),
    calls = 0,
    release;
  const publisher = {
    queue: [],
    async configure() {},
    snapshot: () => ({ accepted: 0, queued: 0, rejected: 0 }),
    async publish() {
      if (++calls === 1) return true;
      return new Promise((resolve) => {
        release = () => resolve(true);
      });
    },
  };
  const demo = await startDemo({ port: 0, live: true, publisher, now: () => now, autoTick: false });
  t.after(() => demo.stop());
  now += 1000;
  await demo.tick();
  now += 1000;
  const pending = demo.tick();
  await Promise.resolve();
  try {
    now += 4000;
    const overlap = demo.tick();
    assert.equal(demo.state().seats[0].lastSeenAt, now);
    assert.equal(demo.state().seats[0].occupancy, 'EMPTY');
    release();
    await Promise.all([pending, overlap]);
  } finally {
    release?.();
  }
});
