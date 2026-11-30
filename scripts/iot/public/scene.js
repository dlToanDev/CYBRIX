// Small local 3D renderer: world-space meshes, perspective camera and depth-sorted faces.
// Canvas keeps the demo usable offline and on machines without WebGL/GPU support.
const LABELS = { OCCUPIED: 'Có người', EMPTY: 'Trống', UNKNOWN: 'Chưa rõ' };
const COLORS = { OCCUPIED: '#16b58b', EMPTY: '#528cf0', UNKNOWN: '#c69a52' };
const STATIONS = [
  { code: 'S-08', x: -2 },
  { code: 'S-09', x: 2 },
];
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const sub = (a, b) => a.map((v, i) => v - b[i]);
const dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a) => a.map((v) => v / (Math.hypot(...a) || 1));
const light = unit([-0.6, 1, 0.8]);
function shade(color, amount) {
  return `rgb(${[1, 3, 5].map((i) => Math.round(parseInt(color.slice(i, i + 2), 16) * amount)).join(',')})`;
}
function face(mesh, points, color, alpha = 1) {
  const normal = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
  mesh.push({ points, color: shade(color, 0.68 + 0.32 * Math.max(0, dot(normal, light))), alpha });
}
function box(mesh, x, y, z, w, h, d, color) {
  const p = [
    [x - w / 2, y - h / 2, z - d / 2],
    [x + w / 2, y - h / 2, z - d / 2],
    [x + w / 2, y + h / 2, z - d / 2],
    [x - w / 2, y + h / 2, z - d / 2],
    [x - w / 2, y - h / 2, z + d / 2],
    [x + w / 2, y - h / 2, z + d / 2],
    [x + w / 2, y + h / 2, z + d / 2],
    [x - w / 2, y + h / 2, z + d / 2],
  ];
  for (const indices of [
    [3, 2, 1, 0],
    [4, 5, 6, 7],
    [0, 4, 7, 3],
    [5, 1, 2, 6],
    [7, 6, 2, 3],
    [0, 1, 5, 4],
  ])
    face(
      mesh,
      indices.map((i) => p[i]),
      color,
    );
}
function cylinder(mesh, x, y, z, radius, height, color, axis = 'y') {
  const rings = [-1, 1].map((side) =>
    Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2,
        u = Math.cos(a) * radius,
        v = Math.sin(a) * radius;
      return axis === 'y' ? [x + u, y + (side * height) / 2, z + v] : [x + u, y + v, z + (side * height) / 2];
    }),
  );
  face(mesh, [...rings[0]].reverse(), color);
  face(mesh, rings[1], color);
  for (let i = 0; i < 12; i++) {
    const j = (i + 1) % 12;
    face(mesh, [rings[0][i], rings[0][j], rings[1][j], rings[1][i]], color);
  }
}
function sphere(mesh, x, y, z, radius, color) {
  const point = (i, j) => {
    const a = (i / 7) * Math.PI,
      b = (j / 12) * Math.PI * 2;
    return [
      x + radius * Math.sin(a) * Math.cos(b),
      y + radius * Math.cos(a),
      z + radius * Math.sin(a) * Math.sin(b),
    ];
  };
  for (let i = 0; i < 7; i++)
    for (let j = 0; j < 12; j++)
      face(mesh, [point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1)], color);
}
function station(mesh, x, seat) {
  const color = COLORS[seat.occupancy];
  // Desk, steel frame, computer, keyboard and mouse.
  box(mesh, x, 1.36, -0.65, 2.9, 0.15, 1.35, '#c5a77f');
  for (const dx of [-1.24, 1.24])
    for (const z of [-1.16, -0.14]) box(mesh, x + dx, 0.66, z, 0.08, 1.32, 0.08, '#45576b');
  box(mesh, x, 1.48, -1.02, 0.65, 0.06, 0.35, '#344456');
  box(mesh, x, 1.76, -1.1, 0.12, 0.58, 0.1, '#45576b');
  box(mesh, x, 2.04, -1.1, 1.55, 0.89, 0.1, '#24364c');
  box(mesh, x, 2.04, -1.035, 1.39, 0.71, 0.025, '#b7d9ec');
  box(mesh, x - 0.36, 2.08, -1.015, 0.42, 0.35, 0.016, '#376b9b');
  for (let i = 0; i < 3; i++)
    box(mesh, x + 0.27, 2.2 - i * 0.13, -1.015, 0.48 - i * 0.06, 0.035, 0.016, '#6c9abc');
  box(mesh, x - 0.12, 1.48, -0.32, 0.94, 0.06, 0.32, '#344456');
  for (let i = 0; i < 3; i++) box(mesh, x - 0.12, 1.515, -0.41 + i * 0.09, 0.8, 0.008, 0.025, '#8192a2');
  box(mesh, x + 0.67, 1.48, -0.3, 0.17, 0.07, 0.26, '#344456');
  box(mesh, x + 1.05, 0.66, -0.63, 0.4, 1.14, 0.65, '#24364c');
  box(mesh, x + 1.05, 0.88, -0.295, 0.21, 0.025, 0.02, color);
  // Wheeled chair. The colored upholstery is the filtered state.
  cylinder(mesh, x, 0.13, 0.98, 0.52, 0.08, '#33465a');
  cylinder(mesh, x, 0.49, 0.98, 0.065, 0.69, '#8d9eaf');
  for (const dx of [-0.43, 0.43])
    for (const z of [0.66, 1.3]) cylinder(mesh, x + dx, 0.09, z, 0.09, 0.11, '#24364c');
  box(mesh, x, 0.92, 0.88, 0.95, 0.18, 0.87, color);
  box(mesh, x, 1.43, 1.27, 0.94, 0.92, 0.15, '#34485f');
  box(mesh, x, 1.44, 1.175, 0.75, 0.7, 0.06, color);
  for (const dx of [-0.53, 0.53]) {
    box(mesh, x + dx, 1.12, 0.86, 0.06, 0.39, 0.06, '#45576b');
    box(mesh, x + dx, 1.3, 0.82, 0.14, 0.08, 0.5, '#34485f');
  }
  // Sensor on the front edge of the desk, pointing towards the seat.
  box(mesh, x, 1.35, 0.065, 0.48, 0.19, 0.05, '#347bab');
  for (const dx of [-0.135, 0.135]) {
    cylinder(mesh, x + dx, 1.35, 0.105, 0.085, 0.06, '#d2dfe7', 'z');
    cylinder(mesh, x + dx, 1.35, 0.143, 0.059, 0.025, '#607d8e', 'z');
  }
  if (seat.occupancy === 'OCCUPIED') {
    box(mesh, x, 1.44, 0.8, 0.61, 0.78, 0.35, '#5085ab');
    sphere(mesh, x, 2.06, 0.76, 0.235, '#e4b795');
    sphere(mesh, x, 2.17, 0.8, 0.205, '#384453');
    for (const dx of [-0.37, 0.37]) {
      box(mesh, x + dx, 1.48, 0.65, 0.14, 0.45, 0.18, '#5085ab');
      box(mesh, x + dx, 1.45, 0.34, 0.14, 0.13, 0.52, '#e4b795');
    }
    for (const dx of [-0.18, 0.18]) {
      box(mesh, x + dx, 1.04, 0.56, 0.27, 0.22, 0.62, '#334e70');
      box(mesh, x + dx, 0.59, 0.3, 0.24, 0.77, 0.23, '#334e70');
      box(mesh, x + dx, 0.18, 0.19, 0.26, 0.16, 0.46, '#24364c');
    }
  }
}

export function createRoomScene() {
  const $ = (id) => document.getElementById(id);
  const canvas = $('room-canvas'),
    ctx = canvas.getContext('2d');
  if (!ctx) {
    $('room-link').textContent = 'Không có canvas · dùng bảng ghế bên dưới';
    return { update() {}, unavailable() {}, pause() {}, resume() {} };
  }
  let state = {
    connected: false,
    seats: STATIONS.map((s) => ({ ...s, occupancy: 'UNKNOWN', distanceCm: null })),
  };
  let yaw = -0.42,
    pitch = 0.53,
    radius = 11.8,
    selected = 'S-08',
    beams = true;
  let width = 0,
    height = 0,
    meshes = [],
    raf = null,
    lastFrame = 0,
    visible = true,
    paused = false,
    drag = null;
  let hitTargets = [],
    activeView = 'perspective';
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  function camera() {
    const target = [0, 0.85, 0.25];
    const eye = [
      radius * Math.sin(yaw) * Math.cos(pitch),
      target[1] + radius * Math.sin(pitch),
      target[2] + radius * Math.cos(yaw) * Math.cos(pitch),
    ];
    const forward = unit(sub(target, eye)),
      right = unit(cross(forward, [0, 1, 0])),
      up = cross(right, forward);
    const focal = Math.min(width * 1.12, height * 1.8);
    return (point) => {
      const p = sub(point, eye),
        depth = dot(p, forward);
      return {
        x: width / 2 + (dot(p, right) * focal) / depth,
        y: height * 0.51 - (dot(p, up) * focal) / depth,
        depth,
      };
    };
  }
  function polygon(points, color, alpha = 1, stroke = false, lineWidth = 1) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    if (stroke) {
      ctx.strokeStyle = color;
      ctx.lineWidth = lineWidth;
      ctx.stroke();
    } else {
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function line(points, color, alpha = 1, lineWidth = 1) {
    polygon(points, color, alpha, true, lineWidth);
  }
  function pill(x, y, text, color, background = '#ffffff') {
    ctx.font = '600 11px system-ui, sans-serif';
    const w = ctx.measureText(text).width + 22;
    ctx.fillStyle = background;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 13, w, 26, 7);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
    return w;
  }
  function rebuild() {
    meshes = [];
    for (const { code, x } of STATIONS)
      station(
        meshes,
        x,
        state.seats.find((s) => s.code === code),
      );
    // Shared ESP32 on a small plinth between the two computers.
    box(meshes, 0, 0.55, -1.05, 0.62, 1.1, 0.65, '#d6e1e9');
    box(meshes, 0, 1.15, -1.05, 0.48, 0.08, 0.78, '#213c4b');
    box(meshes, 0, 1.22, -1.07, 0.27, 0.08, 0.32, '#a0b3bd');
    for (const dx of [-0.26, 0.26])
      for (let i = 0; i < 6; i++) box(meshes, dx, 1.15, -1.33 + i * 0.1, 0.08, 0.03, 0.035, '#d7c391');
  }
  function draw(time = 0) {
    if (!width || !height) return;
    const project = camera();
    ctx.clearRect(0, 0, width, height);
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#edf3f8');
    gradient.addColorStop(1, '#f9fbfd');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
    const floor = [
      [-4.25, 0, -2.25],
      [4.25, 0, -2.25],
      [4.25, 0, 3.4],
      [-4.25, 0, 3.4],
    ];
    polygon(floor.map(project), '#dfe8ef');
    line([...floor, floor[0]].map(project), '#c5d3df');
    for (let x = -4; x <= 4; x += 0.5)
      line(
        [
          [x, 0, -2.25],
          [x, 0, 3.4],
        ].map(project),
        '#c5d4df',
        0.55,
      );
    for (let z = -2; z <= 3.4; z += 0.5)
      line(
        [
          [-4.25, 0, z],
          [4.25, 0, z],
        ].map(project),
        '#c5d4df',
        0.55,
      );
    for (const { code, x } of STATIONS) {
      const seat = state.seats.find((s) => s.code === code),
        color = COLORS[seat.occupancy];
      const tile = [
        [x - 1.53, 0.015, -1.48],
        [x + 1.53, 0.015, -1.48],
        [x + 1.53, 0.015, 1.7],
        [x - 1.53, 0.015, 1.7],
      ];
      polygon(tile.map(project), color, 0.06);
      line([...tile, tile[0]].map(project), color, selected === code ? 0.8 : 0.25, selected === code ? 2 : 1);
      const cable = [
        [0, 0.025, -1.65],
        [x + 0.95, 0.025, -1.65],
        [x + 0.95, 0.025, -0.05],
        [x, 0.025, -0.05],
      ];
      line(cable.map(project), state.connected ? '#6696b6' : '#a5afb9', 0.8, 2);
      const shadow = project([x, 0.02, 0.6]);
      ctx.fillStyle = '#1b3b5514';
      ctx.beginPath();
      ctx.ellipse(shadow.x, shadow.y, width * 0.057, height * 0.015, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const faces = [...meshes];
    if (beams && state.connected)
      for (const { code, x } of STATIONS) {
        const seat = state.seats.find((s) => s.code === code);
        if (seat.distanceCm === null) continue;
        const length = seat.distanceCm / 100,
          color = COLORS[seat.occupancy];
        // World units are meters; beam length follows the actual centimeter reading.
        const end = 0.16 + length,
          spread = Math.min(0.42, length * 0.19);
        face(
          faces,
          [
            [x, 1.35, 0.16],
            [x - spread, 1.35, end],
            [x + spread, 1.35, end],
          ],
          color,
          0.16,
        );
        const phase = reduced.matches ? 0.5 : (time / 1300) % 1;
        for (let i = 0; i < 3; i++) {
          const z = 0.16 + length * ((i + phase) / 3),
            r = Math.min(0.3, (z - 0.16) * 0.17 + 0.04);
          const points = Array.from({ length: 25 }, (_, j) => [
            x + Math.cos((j / 24) * Math.PI * 2) * r,
            1.35 + Math.sin((j / 24) * Math.PI * 2) * r,
            z,
          ]);
          faces.push({ points, color, alpha: 0.45, stroke: true });
        }
      }
    faces
      .map((f) => {
        const points = f.points.map(project);
        return { ...f, points, depth: points.reduce((s, p) => s + p.depth, 0) / points.length };
      })
      .sort((a, b) => b.depth - a.depth)
      .forEach((f) => polygon(f.points, f.color, f.alpha, f.stroke, 1.2));
    const esp = project([0, 1.68, -1.05]);
    pill(esp.x, esp.y, 'ESP32', state.connected ? '#187b69' : '#8b7148');
    hitTargets = [];
    for (const { code, x } of STATIONS) {
      const seat = state.seats.find((s) => s.code === code),
        p = project([x, 0.09, 2.15]);
      const w = pill(p.x, p.y, `${code} · ${LABELS[seat.occupancy]}`, COLORS[seat.occupancy]);
      const target = project([x, 1.2, 0.65]);
      hitTargets.push({ code, x: p.x, y: p.y, w, body: target });
    }
  }
  function schedule() {
    if (raf === null && !paused && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  function frame(time) {
    raf = null;
    if (time - lastFrame >= 32) {
      draw(time);
      lastFrame = time;
    }
    if (state.connected && beams && !reduced.matches) schedule();
  }
  function invalidate() {
    draw(performance.now());
    schedule();
  }
  function view(name) {
    activeView = name;
    ({ yaw, pitch, radius } =
      name === 'top'
        ? { yaw: 0, pitch: 1.48, radius: 12.5 }
        : name === 'front'
          ? { yaw: 0, pitch: 0.18, radius: 12.4 }
          : { yaw: -0.42, pitch: 0.53, radius: 11.8 });
    document
      .querySelectorAll('[data-view]')
      .forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === activeView)));
    invalidate();
  }
  function select(code) {
    selected = code;
    for (const s of STATIONS) $(`room-seat-${s.code}`).setAttribute('aria-pressed', String(s.code === code));
    $('room-edit').textContent = `Điều chỉnh ${code} ↓`;
    $('room-edit').href = `#card-${code}`;
    invalidate();
  }
  function zoom(delta) {
    radius = clamp(radius + delta, 8.5, 18);
    invalidate();
  }
  document
    .querySelectorAll('[data-view]')
    .forEach((b) => b.addEventListener('click', () => view(b.dataset.view)));
  $('room-reset').addEventListener('click', () => view('perspective'));
  $('room-zoom-in').addEventListener('click', () => zoom(-1));
  $('room-zoom-out').addEventListener('click', () => zoom(1));
  $('room-beams').addEventListener('change', (e) => {
    beams = e.target.checked;
    invalidate();
  });
  for (const s of STATIONS) $(`room-seat-${s.code}`).addEventListener('click', () => select(s.code));
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0 };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('dragging');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    drag.x = e.clientX;
    drag.y = e.clientY;
    yaw -= dx * 0.008;
    pitch = clamp(pitch + dy * 0.006, 0.12, 1.48);
    document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    invalidate();
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    if (drag.moved < 5) {
      const bounds = canvas.getBoundingClientRect(),
        x = e.clientX - bounds.left,
        y = e.clientY - bounds.top;
      const hit = hitTargets.find(
        (h) =>
          (Math.abs(x - h.x) < h.w / 2 && Math.abs(y - h.y) < 18) ||
          Math.hypot(x - h.body.x, y - h.body.y) < 48,
      );
      if (hit) select(hit.code);
    }
    canvas.releasePointerCapture(e.pointerId);
    drag = null;
    canvas.classList.remove('dragging');
  });
  canvas.addEventListener('lostpointercapture', () => {
    drag = null;
    canvas.classList.remove('dragging');
  });
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(clamp(e.deltaY * 0.008, -1.2, 1.2));
    },
    { passive: false },
  );
  canvas.addEventListener('keydown', (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', 'Home'].includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'Home') return view('perspective');
    if (['+', '=', '-'].includes(e.key)) return zoom(e.key === '-' ? 1 : -1);
    yaw += e.key === 'ArrowLeft' ? -0.1 : e.key === 'ArrowRight' ? 0.1 : 0;
    pitch = clamp(pitch + (e.key === 'ArrowUp' ? 0.08 : e.key === 'ArrowDown' ? -0.08 : 0), 0.12, 1.48);
    document.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    invalidate();
  });
  new ResizeObserver(() => {
    const rect = canvas.getBoundingClientRect(),
      ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    invalidate();
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) invalidate();
  }).observe(canvas);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) invalidate();
  });
  reduced.addEventListener('change', invalidate);
  function update(data) {
    state = data;
    for (const seat of state.seats) {
      const button = $(`room-seat-${seat.code}`);
      button.dataset.occupancy = seat.occupancy;
      button.querySelector('.room-seat-status').textContent = LABELS[seat.occupancy];
      button.querySelector('.room-seat-distance').textContent =
        seat.distanceCm === null ? 'Mất tín hiệu' : `${seat.distanceCm} cm`;
    }
    $('room-link').textContent =
      data.adapterAvailable === false
        ? 'Mất kết nối adapter'
        : !data.connected
          ? 'ESP32 đã ngắt'
          : data.input === 'wokwi'
            ? 'ESP32 / Wokwi'
            : 'Cảm biến ảo · đang chạy';
    $('room-link').classList.toggle('off', !data.connected);
    rebuild();
    invalidate();
  }
  rebuild();
  return {
    update,
    unavailable() {
      update({
        ...state,
        connected: false,
        adapterAvailable: false,
        seats: state.seats.map((s) => ({ ...s, occupancy: 'UNKNOWN', distanceCm: null })),
      });
    },
    pause() {
      paused = true;
      if (raf !== null) cancelAnimationFrame(raf);
      raf = null;
    },
    resume() {
      paused = false;
      invalidate();
    },
  };
}
