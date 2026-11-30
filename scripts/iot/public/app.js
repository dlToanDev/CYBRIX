import { createRoomScene } from './scene.js';

const $ = (id) => document.getElementById(id);
const room = createRoomScene();
const labels = { EMPTY: 'Trống', OCCUPIED: 'Có người', UNKNOWN: 'Chưa rõ' };
let key,
  source,
  state,
  stopped = false;
function error(message) {
  $('error').textContent = message;
  $('error').classList.toggle('hidden', !message);
}
async function request(path, data) {
  const response = await fetch(path, {
    ...(data
      ? {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-IoT-Demo-Key': key },
          body: JSON.stringify(data),
        }
      : {}),
    signal: AbortSignal.timeout(5000),
  });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'Không kết nối được bản demo');
  return body;
}
function button(text, action) {
  const b = document.createElement('button');
  b.type = 'button';
  b.disabled = true;
  b.className = 'secondary';
  b.textContent = text;
  b.addEventListener('click', action);
  return b;
}
async function control(data) {
  try {
    state = await request('/api/control', data);
    error('');
    render(state);
  } catch (e) {
    error(e.message);
  }
}
function buildSeats() {
  for (const code of ['S-08', 'S-09']) {
    const card = document.createElement('article');
    card.className = 'seat-card';
    card.id = `card-${code}`;
    card.innerHTML = `<div class="seat-title"><h2>${code}</h2><span id="status-${code}" class="status">Chưa rõ</span></div><div class="seat-body"><div class="distance"><b id="distance-${code}">150</b><span>cm</span><small>Khoảng cách cảm biến</small></div><svg class="chair" id="chair-${code}" viewBox="0 0 64 72" aria-label="Minh họa ghế"><rect x="14" y="24" width="36" height="27" rx="7"/><path d="M10 35V53Q10 59 17 59H47Q54 59 54 53V35M18 59V69M46 59V69" fill="none"/><g class="person"><circle cx="32" cy="12" r="9"/><rect x="21" y="23" width="22" height="26" rx="8"/></g></svg></div><label class="range-label" for="range-${code}"><span>Gần · có người</span><span>Xa · ghế trống</span></label><input id="range-${code}" type="range" min="2" max="400" step="1" value="150" aria-label="Khoảng cách ghế ${code}"><div class="seat-actions" id="actions-${code}"></div><p class="sensor-note" id="note-${code}">Đang chờ mẫu cảm biến…</p>`;
    $('seats').append(card);
    $(`range-${code}`).addEventListener('change', (e) =>
      control({ action: 'distance', seat: code, value: Number(e.target.value) }),
    );
    $(`range-${code}`).addEventListener('input', (e) => {
      $(`distance-${code}`).textContent = e.target.value;
    });
    const actions = $(`actions-${code}`);
    actions.append(
      button('Có người', () => control({ action: 'distance', seat: code, value: 40 })),
      button('Trống', () => control({ action: 'distance', seat: code, value: 150 })),
      button('Nhiễu', () =>
        control({ action: 'noise', seat: code, value: !state.seats.find((s) => s.code === code).noisy }),
      ),
      button('Mất cảm biến', () => control({ action: 'distance', seat: code, value: null })),
    );
  }
}
function render(data) {
  room.update(data);
  source = data.input;
  $('source').disabled = false;
  $('connection').disabled = false;
  $('mode').textContent = data.mode === 'LIVE' ? 'Đã bật kết nối API' : 'Bản xem tại máy';
  $('api-badge').textContent = data.mode === 'LIVE' ? 'API THẬT · DEMO' : 'OFFLINE';
  $('api-detail').textContent =
    data.api.lastError ||
    (data.mode === 'LIVE'
      ? 'Quan sát được gửi vào API CyberGuard bằng service token. Mở sơ đồ để xem ghế cập nhật.'
      : 'Bạn đang xem tín hiệu cảm biến tại máy. Chưa gửi dữ liệu vào API CyberGuard.');
  $('accepted').textContent = data.api.accepted;
  $('queued').textContent = data.api.queued;
  $('rejected').textContent = data.api.rejected;
  $('source').value = source;
  $('connection-dot').classList.toggle('off', !data.connected);
  $('connection-label').textContent = data.connected ? 'ESP32 đang kết nối' : 'Đã ngắt ESP32';
  $('connection').textContent = data.connected ? 'Ngắt ESP32' : 'Kết nối lại';
  $('transport-caption').textContent =
    source === 'virtual' ? 'Hai cảm biến ảo · nhận mẫu mỗi giây' : 'Chờ dữ liệu từ sketch ESP32 qua HTTP';
  document.querySelector('.circuit').classList.toggle('disconnected', !data.connected);
  $('esp-led').setAttribute('fill', data.connected ? '#34d399' : '#fbbf24');
  $('diagram-state').textContent = data.mode === 'LIVE' ? 'SIMULATED → API' : 'BẢN XEM TẠI MÁY';
  for (const seat of data.seats) {
    const status = $(`status-${seat.code}`);
    status.textContent = labels[seat.occupancy];
    status.className = `status ${seat.occupancy}`;
    const range = $(`range-${seat.code}`);
    range.disabled = source !== 'virtual' || !data.connected;
    if (document.activeElement !== range) range.value = seat.inputCm ?? 150;
    $(`distance-${seat.code}`).textContent = seat.distanceCm ?? '—';
    $(`chair-${seat.code}`).classList.toggle('occupied', seat.occupancy === 'OCCUPIED');
    $(`note-${seat.code}`).textContent = !data.connected
      ? 'Ngừng gửi · backend sẽ tự phát hiện mất tín hiệu'
      : seat.distanceCm === null
        ? 'Không có phép đo hợp lệ · Chưa rõ'
        : seat.pending
          ? `Đang xác nhận ${seat.samples}/3 mẫu liên tiếp…`
          : seat.noisy
            ? 'Tín hiệu nhiễu · lọc bằng 3 mẫu liên tiếp'
            : 'Tín hiệu ổn định · nguồn SIMULATED';
    const actions = $(`actions-${seat.code}`).querySelectorAll('button');
    actions.forEach((b) => {
      b.disabled = source !== 'virtual' || !data.connected;
    });
    actions[2].classList.toggle('noise-active', seat.noisy);
  }
  $('event-count').textContent = `${data.history.length} sự kiện`;
  const fragment = document.createDocumentFragment();
  for (const event of data.history.slice(0, 8)) {
    const row = document.createElement('div');
    row.className = `event-item ${event.occupancy}`;
    const dot = document.createElement('i'),
      copy = document.createElement('div'),
      title = document.createElement('b'),
      small = document.createElement('small'),
      time = document.createElement('time');
    title.textContent = `${event.seat_id} · ${labels[event.occupancy]}`;
    small.textContent = `SIMULATED · ${event.delivery}`;
    time.textContent = new Date(event.observed_at).toLocaleTimeString('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    copy.append(title, small);
    row.append(dot, copy, time);
    fragment.append(row);
  }
  $('events').replaceChildren(fragment);
  $('payload').textContent = data.history.length
    ? JSON.stringify(
        Object.fromEntries(Object.entries(data.history[0]).filter(([k]) => k !== 'delivery')),
        null,
        2,
      )
    : 'Chưa có dữ liệu';
}
async function poll() {
  if (stopped) return;
  try {
    state = await request('/api/state');
    error('');
    render(state);
  } catch {
    room.unavailable();
    error('Không kết nối được adapter. Kiểm tra tiến trình demo tại máy.');
  }
  setTimeout(poll, 800);
}
async function main() {
  try {
    const boot = await request('/api/bootstrap');
    key = boot.key;
    $('pairing-key').value = key;
    buildSeats();
    $('source').addEventListener('change', (e) => control({ action: 'source', value: e.target.value }));
    $('connection').addEventListener('click', () =>
      control({ action: 'connection', value: !state.connected }),
    );
    $('copy-key').addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(key);
        $('copy-key').textContent = 'Đã sao chép';
      } catch {
        $('pairing-key').type = 'text';
        $('pairing-key').select();
        $('copy-key').textContent = 'Chọn và sao chép khóa';
      }
    });
    await poll();
  } catch {
    error('Không khởi động được bản xem. Tải lại trang để thử lại.');
  }
}
window.addEventListener('pagehide', () => {
  stopped = true;
  room.pause();
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) {
    stopped = false;
    room.resume();
    poll();
  }
});
main();
