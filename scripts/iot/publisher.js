import { readFile } from 'node:fs/promises';
import { writeFileAtomic } from '../src/lib/atomic-write.js';
import { apiBase, fetchWithRetry } from '../src/lib/http.js';
import { validateSeat } from '../src/lib/contracts.js';
import { CAMERA_CODE, SEATS } from './engine.js';

export class ApiPublisher {
  constructor({
    apiUrl,
    env = process.env,
    spool = 'tmp/iot-demo/outbox.json',
    fetcher = fetchWithRetry,
  } = {}) {
    this.base = apiBase(apiUrl);
    this.env = env;
    this.spool = spool;
    this.fetcher = fetcher;
    this.queue = [];
    this.counts = { accepted: 0, duplicate: 0, stale: 0, rejected: 0 };
    this.lastError = null;
  }
  async request(path, init = {}) {
    const response = await this.fetcher(this.base + path, init, {
      retries: 1,
      baseDelayMs: 100,
      timeoutMs: 3000,
    });
    if (!response.ok) throw new Error(`API_HTTP_${response.status}`);
    return response.status === 204 ? null : response.json();
  }
  async configure() {
    const password = this.env.SEED_ADMIN_PASSWORD,
      token = this.env.CG_SEATSYNC_TOKEN || this.env.SEED_SEATSYNC_TOKEN;
    if (!password || !token) throw new Error('LIVE_ENV_REQUIRED');
    this.token = token;
    const login = await this.fetcher(
      this.base + '/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: this.env.CG_DEMO_ADMIN || 'admin', password }),
      },
      { retries: 0, timeoutMs: 5000 },
    );
    if (!login.ok) throw new Error('DEMO_LOGIN_FAILED');
    await login.body?.cancel();
    const cookies = new Map(
      login.headers.getSetCookie().map((c) => {
        const first = c.split(';')[0],
          i = first.indexOf('=');
        return [first.slice(0, i), first.slice(i + 1)];
      }),
    );
    const headers = {
      'Content-Type': 'application/json',
      Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; '),
      'X-CSRF-Token': cookies.get('cg_csrf') || '',
    };
    const call = (path, method = 'GET', body) =>
      this.request(path, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
    try {
      const cameras = await call('/cameras');
      let camera = cameras.find((c) => c.code === CAMERA_CODE);
      if (camera && camera.sourceType !== 'SIMULATED') throw new Error('DEMO_CAMERA_CONFLICT');
      if (!camera)
        camera = await call('/cameras', 'POST', {
          code: CAMERA_CODE,
          name: 'ESP32 + cảm biến ghế · SIMULATED',
          sourceType: 'SIMULATED',
          sourceRef: 'SIMULATED',
        });
      else if (camera.status !== 'ACTIVE') await call(`/cameras/${camera.id}`, 'PATCH', { status: 'ACTIVE' });
      const seats = await call('/seat-states');
      for (const [index, code] of SEATS.entries()) {
        const seat = seats.find((s) => s.seatCode === code);
        if (!seat) throw new Error('DEMO_SEATS_REQUIRED');
        const left = index ? 0.55 : 0,
          right = index ? 1 : 0.45;
        await call('/camera-seat-regions', 'PUT', {
          cameraId: camera.id,
          seatId: seat.seatId,
          polygon: [
            [left, 0],
            [right, 0],
            [right, 1],
            [left, 1],
          ],
        });
      }
    } finally {
      await call('/auth/logout', 'POST').catch(() => {});
    }
    try {
      const saved = JSON.parse(await readFile(this.spool, 'utf8'));
      if (
        !Array.isArray(saved) ||
        saved.length > 500 ||
        saved.some(
          (e) =>
            !validateSeat(e) ||
            e.camera_id !== CAMERA_CODE ||
            e.source !== 'SIMULATED' ||
            !SEATS.includes(e.seat_id),
        )
      )
        throw new Error('INVALID_SPOOL');
      this.queue = saved;
    } catch (error) {
      if (error.code !== 'ENOENT') throw new Error('INVALID_SPOOL');
    }
  }
  async publish(events) {
    if (
      events.some(
        (e) =>
          !validateSeat(e) ||
          e.source !== 'SIMULATED' ||
          e.camera_id !== CAMERA_CODE ||
          !SEATS.includes(e.seat_id),
      )
    )
      throw new Error('INVALID_OBSERVATION');
    const byId = new Map(this.queue.map((e) => [e.event_id, e]));
    for (const event of events) {
      if (byId.has(event.event_id) && JSON.stringify(byId.get(event.event_id)) !== JSON.stringify(event))
        throw new Error('EVENT_ID_REUSED');
      byId.set(event.event_id, event);
    }
    if (byId.size > 500) {
      this.lastError = 'Hàng đợi đầy; đang chờ API phục hồi';
      return false;
    }
    this.queue = [...byId.values()];
    await writeFileAtomic(this.spool, JSON.stringify(this.queue));
    try {
      while (this.queue.length) {
        const batch = this.queue.slice(0, 100);
        const data = await this.request('/internal/seat-observations', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.token}` },
          body: JSON.stringify({ observations: batch }),
        });
        if (
          !Array.isArray(data.results) ||
          data.results.length !== batch.length ||
          data.results.some(
            (r, i) => r.eventId !== batch[i].event_id || !Object.hasOwn(this.counts, r.status),
          )
        )
          throw new Error('INVALID_ACK');
        for (const r of data.results) this.counts[r.status]++;
        this.queue = this.queue.slice(batch.length);
        await writeFileAtomic(this.spool, JSON.stringify(this.queue));
        this.lastError = data.results.some((r) => r.status === 'rejected')
          ? 'API từ chối một số quan sát; kiểm tra cấu hình camera/ghế'
          : null;
      }
      return true;
    } catch {
      this.lastError = 'Chưa gửi được vào API; dữ liệu đang được giữ để gửi lại';
      return false;
    }
  }
  snapshot() {
    return { ...this.counts, queued: this.queue.length, lastError: this.lastError };
  }
}
