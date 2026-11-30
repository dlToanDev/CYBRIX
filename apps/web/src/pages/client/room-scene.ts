import { canStand, roomWorld, walkingPath, type Point, type RoomZone, type WorldStation } from './room-world';

type Vec = [number, number, number];
type Face = { points: Vec[]; color: string };
type Projected = { x: number; y: number; depth: number };
type Direction = 'forward' | 'back' | 'left' | 'right';
type SceneOptions = {
  onArrive: (code: string) => void;
  onStatus: (message: string, moving: boolean) => void;
  placeLabel: (code: string, x: number, y: number, visible: boolean) => void;
};
export type RoomScene = ReturnType<typeof createRoomScene>;
const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (a: Vec): Vec => {
  const d = Math.hypot(...a) || 1;
  return [a[0] / d, a[1] / d, a[2] / d];
};
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const light = unit([-0.5, 1, 0.7]);

function box(mesh: Face[], x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
  const p: Vec[] = [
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
  ]) {
    const points = indices.map((i) => p[i]);
    const amount =
      0.6 + 0.4 * Math.max(0, dot(unit(cross(sub(points[1], points[0]), sub(points[2], points[0]))), light));
    const rgb = [1, 3, 5].map((i) => Math.round(parseInt(color.slice(i, i + 2), 16) * amount));
    mesh.push({ points, color: `rgb(${rgb.join(',')})` });
  }
}

function person(mesh: Face[], x: number, z: number, color: string, walk = 0, sitting = false) {
  const base = sitting ? 0.48 : 0;
  box(mesh, x, 1.15 + base, z, 0.38, 0.58, 0.25, color);
  box(mesh, x, 1.62 + base, z, 0.31, 0.34, 0.3, '#efc09b');
  box(mesh, x, 1.8 + base, z + 0.025, 0.33, 0.12, 0.32, '#18253d');
  for (const side of [-1, 1]) {
    box(
      mesh,
      x + side * 0.26,
      1.1 + base,
      z + (sitting ? -0.15 : Math.sin(walk) * side * 0.09),
      0.13,
      0.5,
      0.16,
      color,
    );
    box(
      mesh,
      x + side * 0.11,
      0.43 + base,
      z + (sitting ? -0.18 : Math.sin(walk) * side * 0.13),
      0.16,
      0.81,
      0.19,
      '#263b5a',
    );
    box(
      mesh,
      x + side * 0.11,
      0.08 + base,
      z - 0.06 + (sitting ? -0.18 : Math.sin(walk) * side * 0.13),
      0.19,
      0.15,
      0.31,
      '#e3edff',
    );
  }
}

function workstation(mesh: Face[], s: WorldStation) {
  const { x, z } = s;
  const accent = s.maintenance ? '#f5b249' : s.available ? '#36d6c2' : '#7f8ff0';
  // Gaming desk, legs, computer tower, screen, keyboard and chair in world coordinates.
  box(mesh, x, 0.98, z, 1.85, 0.12, 1.12, '#26344f');
  box(mesh, x, 0.99, z + 0.57, 1.85, 0.045, 0.035, accent);
  for (const dx of [-0.78, 0.78]) box(mesh, x + dx, 0.48, z, 0.07, 0.96, 0.8, '#19243b');
  box(mesh, x + 0.69, 1.3, z - 0.03, 0.31, 0.55, 0.48, '#101d34');
  box(mesh, x + 0.69, 1.3, z + 0.22, 0.2, 0.37, 0.02, accent);
  box(mesh, x - 0.13, 1.16, z - 0.24, 0.09, 0.3, 0.08, '#5f7392');
  box(mesh, x - 0.13, 1.55, z - 0.27, 1.15, 0.65, 0.1, '#0a1529');
  box(
    mesh,
    x - 0.13,
    1.55,
    z - 0.207,
    1.03,
    0.53,
    0.025,
    s.maintenance ? '#7b571f' : s.available ? '#114b69' : '#312e6e',
  );
  box(mesh, x - 0.33, 1.58, z - 0.187, 0.36, 0.26, 0.016, accent);
  box(mesh, x + 0.13, 1.63, z - 0.187, 0.3, 0.035, 0.016, '#a8d7eb');
  box(mesh, x + 0.09, 1.51, z - 0.187, 0.22, 0.025, 0.016, '#6694b9');
  box(mesh, x - 0.18, 1.065, z + 0.32, 0.7, 0.035, 0.24, '#637f9a');
  box(mesh, x + 0.38, 1.08, z + 0.34, 0.13, 0.06, 0.19, accent);
  box(mesh, x, 0.57, z + 1.03, 0.67, 0.14, 0.65, '#1d2d47');
  box(mesh, x, 0.3, z + 1.03, 0.09, 0.54, 0.09, '#7187a7');
  box(mesh, x, 0.08, z + 1.03, 0.65, 0.08, 0.57, '#18283e');
  box(mesh, x, 1, z + 1.32, 0.65, 0.8, 0.13, '#1b2a45');
  box(mesh, x, 1.03, z + 1.24, 0.46, 0.58, 0.025, accent);
  if (!s.available && !s.maintenance) person(mesh, x, z + 0.95, '#7065ca', 0, true);
}

/** Local perspective 3D renderer and navigation. No external assets or GPU requirement. */
export function createRoomScene(canvas: HTMLCanvasElement, zone: RoomZone, options: SceneOptions) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  let world = roomWorld(zone);
  let player = { ...world.entrance };
  let path: Point[] = [];
  let targetCode = '';
  const center: Vec = [(world.minX + world.maxX) / 2, 0, (world.minZ + world.maxZ) / 2];
  const span = Math.max(world.maxX - world.minX, world.maxZ - world.minZ);
  let yaw = 0.36,
    pitch = 0.83,
    zoom = 1;
  let width = 1,
    height = 1,
    raf = 0,
    lastFrame = 0,
    walking = 0,
    destroyed = false;
  let staticMesh: Face[] = [];
  let drag: { x: number; y: number; moved: boolean; pointer: number } | null = null;
  const keys = new Set<string>();
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');

  function camera() {
    const radius = span * 1.18 * zoom;
    const eye: Vec = [
      center[0] + radius * Math.sin(yaw) * Math.cos(pitch),
      radius * Math.sin(pitch),
      center[2] + radius * Math.cos(yaw) * Math.cos(pitch),
    ];
    const forward = unit(sub(center, eye)),
      right = unit(cross(forward, [0, 1, 0])),
      up = cross(right, forward);
    const focal = Math.min(width * 0.86, height * 1.25);
    const project = (point: Vec): Projected => {
      const p = sub(point, eye),
        depth = dot(p, forward);
      return {
        x: width / 2 + (dot(p, right) * focal) / depth,
        y: height * 0.48 - (dot(p, up) * focal) / depth,
        depth,
      };
    };
    return { project, eye, forward, right, up, focal };
  }
  function polygon(points: Projected[], color: string, stroke = false, lineWidth = 1) {
    if (points.some((p) => p.depth <= 0.2)) return;
    ctx!.beginPath();
    points.forEach((p, i) => (i ? ctx!.lineTo(p.x, p.y) : ctx!.moveTo(p.x, p.y)));
    if (stroke) {
      ctx!.strokeStyle = color;
      ctx!.lineWidth = lineWidth;
      ctx!.stroke();
    } else {
      ctx!.closePath();
      ctx!.fillStyle = color;
      ctx!.fill();
    }
  }
  function rebuild() {
    staticMesh = [];
    const w = world.maxX - world.minX,
      d = world.maxZ - world.minZ;
    box(staticMesh, center[0], 0.55, world.minZ, w, 1.1, 0.12, '#1c2a46');
    box(staticMesh, world.minX, 0.55, center[2], 0.12, 1.1, d, '#1c2a46');
    box(staticMesh, center[0], 1.12, world.minZ, w, 0.045, 0.14, '#27a5d5');
    box(staticMesh, world.minX, 1.12, center[2], 0.14, 0.045, d, '#6770d8');
    for (const s of world.stations) workstation(staticMesh, s);
    // Reception counter at the entry, separated from the walkable entrance.
    box(staticMesh, world.minX + 1.1, 0.6, world.maxZ - 0.7, 1.5, 1.2, 0.65, '#1c2e4c');
    box(staticMesh, world.minX + 1.1, 1.22, world.maxZ - 0.7, 1.7, 0.08, 0.78, '#5984a3');
  }
  function stop(message = 'Chọn một máy trống để đi tới và đăng nhập.') {
    path = [];
    targetCode = '';
    options.onStatus(message, false);
    requestDraw();
  }
  function go(to: Point, code = '') {
    keys.clear();
    const next = walkingPath(world, player, to);
    if (!next) {
      stop('Chưa có lối đi đến vị trí này. Chọn một máy khác hoặc nhờ quầy kiểm tra bố trí.');
      return;
    }
    path = next;
    targetCode = code;
    options.onStatus(code ? `Đang đi đến ${code}…` : 'Đang di chuyển…', true);
    if (reduced.matches) {
      player = { ...to };
      path = [];
      finish();
    }
    requestDraw();
  }
  function select(code: string) {
    const s = world.stations.find((s) => s.code === code);
    if (!s?.available) {
      stop(s?.maintenance ? 'Máy đang bảo trì. Hãy chọn máy khác.' : 'Máy đang có khách. Hãy chọn máy khác.');
      return;
    }
    canvas.focus({ preventScroll: true });
    go({ x: s.x, z: s.z + 2.05 }, code);
  }
  function finish() {
    const code = targetCode;
    targetCode = '';
    options.onStatus('Đã đến nơi. Chọn máy hoặc nhấn E để đăng nhập máy ở gần.', false);
    if (code && world.stations.find((s) => s.code === code)?.available) options.onArrive(code);
  }
  function walk(dx: number, dz: number) {
    const x = { x: player.x + dx, z: player.z };
    if (canStand(world, x)) player = x;
    const z = { x: player.x, z: player.z + dz };
    if (canStand(world, z)) player = z;
  }
  function draw(time: number) {
    raf = 0;
    if (destroyed || document.hidden) return;
    const dt = Math.min(0.04, Math.max(0, (time - lastFrame) / 1000 || 0.016));
    lastFrame = time;
    if (keys.size) {
      const forward =
        Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown'));
      const right =
        Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'));
      const magnitude = Math.hypot(forward, right) || 1;
      walk(
        ((right * Math.cos(yaw) - forward * Math.sin(yaw)) * dt * 4) / magnitude,
        ((-forward * Math.cos(yaw) - right * Math.sin(yaw)) * dt * 4) / magnitude,
      );
      walking += dt * 11;
    } else if (path.length) {
      const to = path[0],
        dx = to.x - player.x,
        dz = to.z - player.z,
        distance = Math.hypot(dx, dz);
      const amount = dt * 5;
      if (distance <= amount) {
        player = { ...to };
        path.shift();
        if (!path.length) finish();
      } else player = { x: player.x + (dx * amount) / distance, z: player.z + (dz * amount) / distance };
      walking += dt * 11;
    }
    const { project } = camera();
    const gradient = ctx!.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#070e21');
    gradient.addColorStop(1, '#101e37');
    ctx!.fillStyle = gradient;
    ctx!.fillRect(0, 0, width, height);
    const floor: Vec[] = [
      [world.minX, 0, world.minZ],
      [world.maxX, 0, world.minZ],
      [world.maxX, 0, world.maxZ],
      [world.minX, 0, world.maxZ],
    ];
    polygon(floor.map(project), '#15253b');
    polygon([...floor, floor[0]].map(project), '#3c7094', true, 2);
    for (let x = Math.ceil(world.minX); x < world.maxX; x++) {
      polygon(
        [
          [x, 0.005, world.minZ],
          [x, 0.005, world.maxZ],
        ].map((p) => project(p as Vec)),
        '#21364f',
        true,
      );
    }
    for (let z = Math.ceil(world.minZ); z < world.maxZ; z++) {
      polygon(
        [
          [world.minX, 0.005, z],
          [world.maxX, 0.005, z],
        ].map((p) => project(p as Vec)),
        '#21364f',
        true,
      );
    }
    // Planned route and the player's ground marker are rendered before furniture.
    if (path.length) {
      const pts = [player, ...path].map((p) => project([p.x, 0.025, p.z]));
      ctx!.setLineDash([4, 5]);
      polygon(pts, '#38d5cf', true, 2);
      ctx!.setLineDash([]);
    }
    const ring = Array.from({ length: 24 }, (_, i) =>
      project([
        player.x + Math.cos((i * Math.PI) / 12) * 0.47,
        0.03,
        player.z + Math.sin((i * Math.PI) / 12) * 0.47,
      ]),
    );
    polygon(ring, '#2d9bb8');
    const mesh = [...staticMesh];
    person(mesh, player.x, player.z, '#25d1d7', keys.size || path.length ? walking : 0);
    mesh
      .map((f) => ({ color: f.color, points: f.points.map(project) }))
      .filter((f) => f.points.every((p) => p.depth > 0.2))
      .sort(
        (a, b) =>
          b.points.reduce((n, p) => n + p.depth, 0) / b.points.length -
          a.points.reduce((n, p) => n + p.depth, 0) / a.points.length,
      )
      .forEach((f) => polygon(f.points, f.color));
    const nearestRow = world.stations.reduce(
      (near, s) => (Math.abs(s.z + 2.05 - player.z) < Math.abs(near.z + 2.05 - player.z) ? s : near),
      world.stations[0],
    )?.row;
    for (const s of world.stations) {
      const p = project([s.x, 2.45, s.z]);
      options.placeLabel(
        s.code,
        p.x,
        p.y,
        (width >= 600 || s.row === nearestRow) &&
          p.depth > 0.2 &&
          p.x > 40 &&
          p.x < width - 40 &&
          p.y > 38 &&
          p.y < height - 15,
      );
    }
    const p = project([player.x, 2.1, player.z]);
    ctx!.font = '700 12px system-ui';
    ctx!.textAlign = 'center';
    ctx!.fillStyle = '#9af4f2';
    ctx!.fillText('BẠN', p.x, p.y);
    const entry = project([world.entrance.x, 0.04, world.maxZ - 0.4]);
    ctx!.font = '600 11px system-ui';
    ctx!.fillStyle = '#93b2cc';
    ctx!.fillText('LỐI VÀO', entry.x, entry.y);
    if (path.length || keys.size) requestDraw();
  }
  function requestDraw() {
    if (!raf && !destroyed && !document.hidden) raf = requestAnimationFrame(draw);
  }
  function resize() {
    width = canvas.clientWidth || 800;
    height = canvas.clientHeight || 560;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    requestDraw();
  }
  const observer = new ResizeObserver(resize);
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return;
    canvas.focus({ preventScroll: true });
    drag = { x: e.clientX, y: e.clientY, moved: false, pointer: e.pointerId };
    canvas.setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    yaw -= dx * 0.006;
    pitch = clamp(pitch + dy * 0.004, 0.4, 1.3);
    drag.x = e.clientX;
    drag.y = e.clientY;
    requestDraw();
  };
  const up = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.pointer) return;
    const clicked = !drag.moved;
    drag = null;
    if (!clicked) return;
    const rect = canvas.getBoundingClientRect();
    const { eye, forward, right, up, focal } = camera();
    const px = (e.clientX - rect.left - width / 2) / focal,
      py = -(e.clientY - rect.top - height * 0.48) / focal;
    const ray: Vec = [
      forward[0] + right[0] * px + up[0] * py,
      forward[1] + right[1] * px + up[1] * py,
      forward[2] + right[2] * px + up[2] * py,
    ];
    const t = -eye[1] / ray[1];
    if (t > 0) go({ x: eye[0] + ray[0] * t, z: eye[2] + ray[2] * t });
  };
  const cancel = () => {
    drag = null;
  };
  const wheel = (e: WheelEvent) => {
    e.preventDefault();
    zoom = clamp(zoom * Math.exp(e.deltaY * 0.001), 0.55, 1.65);
    requestDraw();
  };
  const keydown = (e: KeyboardEvent) => {
    const key = e.key.toLowerCase();
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
      e.preventDefault();
      path = [];
      targetCode = '';
      if (!keys.size) options.onStatus('Bạn đang tự di chuyển. Nhấn E khi đến gần máy trống.', true);
      keys.add(key);
      requestDraw();
    } else if (key === 'e' || key === 'enter') {
      e.preventDefault();
      const s = world.stations
        .filter((s) => s.available)
        .sort(
          (a, b) =>
            Math.hypot(player.x - a.x, player.z - a.z - 2.05) -
            Math.hypot(player.x - b.x, player.z - b.z - 2.05),
        )[0];
      if (s && Math.hypot(player.x - s.x, player.z - s.z - 2.05) < 1.4) select(s.code);
      else options.onStatus('Đến gần ghế trống rồi nhấn E, hoặc bấm trực tiếp vào mã máy.', false);
    }
  };
  const keyup = (e: KeyboardEvent) => {
    const wasMoving = keys.delete(e.key.toLowerCase());
    if (wasMoving && !keys.size && !path.length)
      options.onStatus('Đến gần máy trống rồi nhấn E, hoặc bấm vào mã máy.', false);
  };
  const blur = () => {
    keys.clear();
  };
  const visibility = () => {
    keys.clear();
    if (!document.hidden) {
      lastFrame = 0;
      requestDraw();
    }
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('keydown', keydown);
  canvas.addEventListener('blur', blur);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', blur);
  document.addEventListener('visibilitychange', visibility);
  observer.observe(canvas);
  rebuild();
  resize();
  return {
    select,
    stop,
    reset() {
      yaw = 0.36;
      pitch = 0.83;
      zoom = 1;
      requestDraw();
    },
    zoom(amount: number) {
      zoom = clamp(zoom * amount, 0.55, 1.65);
      requestDraw();
    },
    move(direction: Direction) {
      const forward = direction === 'forward' ? 1 : direction === 'back' ? -1 : 0;
      const right = direction === 'right' ? 1 : direction === 'left' ? -1 : 0;
      go({
        x: player.x + (right * Math.cos(yaw) - forward * Math.sin(yaw)) * 1.4,
        z: player.z + (-forward * Math.cos(yaw) - right * Math.sin(yaw)) * 1.4,
      });
    },
    update(next: RoomZone) {
      world = roomWorld(next);
      if (targetCode && !world.stations.find((s) => s.code === targetCode)?.available)
        stop('Máy vừa có khách hoặc chuyển bảo trì. Hãy chọn máy khác.');
      rebuild();
      requestDraw();
    },
    destroy() {
      destroyed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', cancel);
      canvas.removeEventListener('wheel', wheel);
      canvas.removeEventListener('keydown', keydown);
      canvas.removeEventListener('blur', blur);
      window.removeEventListener('keyup', keyup);
      window.removeEventListener('blur', blur);
      document.removeEventListener('visibilitychange', visibility);
    },
  };
}
