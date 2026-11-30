import { createServer } from 'node:http';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { ApiPublisher } from './publisher.js';
import { CAMERA_CODE, DEVICE_ID, RULES, SEATS, SensorEngine, makeObservation } from './engine.js';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
};
function json(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}
async function body(req) {
  if (!req.headers['content-type']?.startsWith('application/json')) throw new Error('INVALID_BODY');
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (Buffer.byteLength(text) > 8192) throw new Error('INVALID_BODY');
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('INVALID_BODY');
  }
}
export async function startDemo({
  port = 3210,
  live = false,
  apiUrl,
  publisher,
  now = Date.now,
  autoTick = true,
} = {}) {
  const key = randomBytes(24).toString('hex'),
    engine = new SensorEngine({ now }),
    boot = randomUUID().slice(0, 12);
  let sequence = 0,
    sampleRound = 0,
    source = 'virtual',
    connected = true,
    busy = null,
    timer,
    stopped = false;
  const distances = new Map(SEATS.map((code) => [code, 150])),
    noisy = new Set(),
    lastPublished = new Map(),
    history = [];
  const bridge = live ? publisher || new ApiPublisher({ apiUrl }) : null;
  if (bridge) await bridge.configure();
  function state() {
    const at = now();
    const seats = engine.snapshot().map((s) => ({
      ...s,
      ageSeconds: s.lastSeenAt === null ? null : Math.max(0, (at - s.lastSeenAt) / 1000),
      deviceSignalLost: !connected,
      inputCm: distances.get(s.code),
      noisy: noisy.has(s.code),
    }));
    return {
      source: 'SIMULATED',
      mode: live ? 'LIVE' : 'OFFLINE',
      input: source,
      connected,
      cameraCode: CAMERA_CODE,
      deviceId: DEVICE_ID,
      rules: RULES,
      seats,
      history: [...history],
      api: bridge
        ? bridge.snapshot()
        : { accepted: 0, duplicate: 0, stale: 0, rejected: 0, queued: 0, lastError: null },
      now: new Date(at).toISOString(),
    };
  }
  async function tick() {
    if (stopped) return;
    const at = now();
    sampleRound++;
    if (connected && source === 'virtual') {
      for (const code of SEATS) {
        const distance = noisy.has(code) ? (sampleRound % 2 ? 50 : 150) : distances.get(code);
        engine.ingest({
          device_id: DEVICE_ID,
          reading_id: `virtual-${boot}-${sequence++}-${code}`,
          seat_id: code,
          distance_cm: distance,
        });
      }
    }
    const snapshot = engine.snapshot();
    // Keep sampling while API delivery is slow. Only one HTTP writer runs at a time.
    if (busy || !connected) return busy;
    busy = (async () => {
      const pending = snapshot.filter((s) => {
        const prev = lastPublished.get(s.code);
        return !prev || prev.occupancy !== s.occupancy || at - prev.at >= RULES.heartbeatMs;
      });
      const events = pending.map((s) => makeObservation(s, at, sequence++, boot));
      let delivered = true;
      if (bridge && (events.length || bridge.queue.length)) delivered = await bridge.publish(events);
      // An unavailable API still has a durable queued copy. Backpressure has no copy:
      // retain the last-published marker so the next tick retries the current state.
      if (bridge && !delivered && events.some((e) => !bridge.queue.some((q) => q.event_id === e.event_id)))
        return;
      for (const [i, seat] of pending.entries()) {
        lastPublished.set(seat.code, { occupancy: seat.occupancy, at });
        history.unshift({ ...events[i], delivery: live ? 'Đã xếp gửi API' : 'Xem trước tại máy' });
      }
      history.splice(30);
    })().finally(() => {
      busy = null;
    });
    return busy;
  }
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
    );
    const address = server.address(),
      actualPort = address?.port;
    const hosts = [`127.0.0.1:${actualPort}`, `localhost:${actualPort}`, `host.wokwi.internal:${actualPort}`];
    if (
      !hosts.includes(req.headers.host) ||
      (req.headers.origin &&
        ![`http://127.0.0.1:${actualPort}`, `http://localhost:${actualPort}`].includes(req.headers.origin))
    )
      return json(res, 403, { error: 'Yêu cầu ngoài bản demo tại máy bị từ chối' });
    const pathname = new URL(req.url, 'http://localhost').pathname;
    try {
      if (req.method === 'GET' && ['/', '/app.js', '/app.css', '/scene.js'].includes(pathname)) {
        const file = pathname === '/' ? 'index.html' : pathname.slice(1),
          ext = file.slice(file.lastIndexOf('.'));
        res.writeHead(200, { 'Content-Type': TYPES[ext] });
        res.end(await readFile(new URL(`./public/${file}`, import.meta.url)));
        return;
      }
      if (req.method === 'GET' && ['/wokwi/diagram.json', '/wokwi/sketch.ino'].includes(pathname)) {
        res.setHeader(
          'Content-Type',
          pathname.endsWith('.json') ? 'application/json' : 'text/plain; charset=utf-8',
        );
        res.setHeader('Content-Disposition', `attachment; filename="${pathname.split('/').pop()}"`);
        res.end(await readFile(new URL(`./wokwi/${pathname.split('/').pop()}`, import.meta.url)));
        return;
      }
      if (req.method === 'GET' && pathname === '/api/bootstrap')
        return json(res, 200, { key, port: actualPort });
      if (req.method === 'GET' && pathname === '/api/state') return json(res, 200, state());
      if (req.method !== 'POST' || !['/api/control', '/api/reading'].includes(pathname))
        return json(res, 404, { error: 'Không tìm thấy' });
      const supplied = req.headers['x-iot-demo-key'];
      if (
        typeof supplied !== 'string' ||
        supplied.length !== key.length ||
        !timingSafeEqual(Buffer.from(supplied), Buffer.from(key))
      )
        return json(res, 403, { error: 'Thiếu hoặc sai khóa ghép nối demo' });
      const data = await body(req);
      if (pathname === '/api/reading') {
        if (source !== 'wokwi' || !connected)
          return json(res, 409, { error: 'Chọn nguồn ESP32/Wokwi và bật kết nối trước' });
        const result = engine.ingest(data);
        return json(res, 202, result);
      }
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('INVALID_CONTROL');
      if (
        data.action === 'source' &&
        ['virtual', 'wokwi'].includes(data.value) &&
        Object.keys(data).length === 2
      ) {
        source = data.value;
        noisy.clear();
        for (const code of SEATS)
          engine.ingest({
            device_id: DEVICE_ID,
            reading_id: `reset-${boot}-${sequence++}-${code}`,
            seat_id: code,
            distance_cm: null,
          });
      } else if (
        data.action === 'connection' &&
        typeof data.value === 'boolean' &&
        Object.keys(data).length === 2
      )
        connected = data.value;
      else if (
        source === 'virtual' &&
        data.action === 'distance' &&
        SEATS.includes(data.seat) &&
        Object.keys(data).length === 3 &&
        (data.value === null || (Number.isFinite(data.value) && data.value >= 2 && data.value <= 400))
      ) {
        distances.set(data.seat, data.value);
        noisy.delete(data.seat);
      } else if (
        source === 'virtual' &&
        data.action === 'noise' &&
        SEATS.includes(data.seat) &&
        typeof data.value === 'boolean' &&
        Object.keys(data).length === 3
      ) {
        if (data.value) noisy.add(data.seat);
        else noisy.delete(data.seat);
      } else throw new Error('INVALID_CONTROL');
      await tick();
      return json(res, 200, state());
    } catch (error) {
      return json(
        res,
        ['INVALID_READING', 'READING_ID_REUSED', 'INVALID_BODY', 'INVALID_CONTROL'].includes(error.message)
          ? 422
          : 500,
        { error: 'Dữ liệu không hợp lệ hoặc demo chưa xử lý được yêu cầu' },
      );
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  if (autoTick) {
    timer = setInterval(() => {
      tick().catch(() => {
        /* Public state reports transport errors; no credential-bearing exception output. */
      });
    }, 1000);
    timer.unref();
  }
  try {
    await tick();
  } catch (error) {
    stopped = true;
    clearInterval(timer);
    await new Promise((resolve) => server.close(resolve));
    throw error;
  }
  return {
    server,
    url: `http://127.0.0.1:${server.address().port}`,
    tick,
    state,
    async stop() {
      stopped = true;
      clearInterval(timer);
      await busy;
      server.closeIdleConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}

export const PUBLIC_DIR = fileURLToPath(new URL('./public/', import.meta.url));
