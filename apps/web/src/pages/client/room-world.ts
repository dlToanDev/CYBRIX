export interface RoomStation {
  code: string;
  name: string;
  row: number;
  column: number;
  available: boolean;
  maintenance: boolean;
}
export interface RoomZone {
  code: string;
  name: string;
  columns: number;
  rows: number;
  stations: RoomStation[];
}
export interface ClientRoom {
  generatedAt: string;
  zones: RoomZone[];
}
export type Point = { x: number; z: number };
export type WorldStation = RoomStation & Point;
export interface RoomWorld {
  stations: WorldStation[];
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  entrance: Point;
}

export function roomWorld(zone: RoomZone): RoomWorld {
  const columnX = (column: number) => column * 2.6 + (column >= Math.ceil(zone.columns / 2) ? 1.6 : 0);
  const minX = -2.3;
  const maxX = columnX(Math.max(0, zone.columns - 1)) + 2.3;
  const maxZ = (Math.max(1, zone.rows) - 1) * 3.7 + 4;
  return {
    stations: zone.stations.map((s) => ({ ...s, x: columnX(s.column), z: s.row * 3.7 })),
    minX,
    maxX,
    minZ: -2.1,
    maxZ,
    entrance: { x: (minX + maxX) / 2, z: maxZ - 1 },
  };
}

/** Include a small walking radius so neither automatic nor keyboard movement crosses a desk/chair. */
export function canStand(world: RoomWorld, p: Point): boolean {
  return (
    p.x >= world.minX + 0.3 &&
    p.x <= world.maxX - 0.3 &&
    p.z >= world.minZ + 0.3 &&
    p.z <= world.maxZ - 0.3 &&
    !world.stations.some((s) => Math.abs(p.x - s.x) < 1.15 && p.z > s.z - 0.9 && p.z < s.z + 1.65)
  );
}

/** Breadth-first routing along the floor, with no diagonal corner cutting through furniture. */
export function walkingPath(world: RoomWorld, from: Point, to: Point): Point[] | null {
  if (!canStand(world, from) || !canStand(world, to)) return null;
  const step = 0.35;
  const cols = Math.ceil((world.maxX - world.minX) / step);
  const rows = Math.ceil((world.maxZ - world.minZ) / step);
  const size = cols * rows;
  const point = (i: number): Point => ({
    x: world.minX + ((i % cols) + 0.5) * step,
    z: world.minZ + (Math.floor(i / cols) + 0.5) * step,
  });
  const index = (p: Point) =>
    Math.min(rows - 1, Math.max(0, Math.floor((p.z - world.minZ) / step))) * cols +
    Math.min(cols - 1, Math.max(0, Math.floor((p.x - world.minX) / step)));
  const safeSegment = (a: Point, b: Point) => {
    const samples = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / 0.06);
    for (let i = 0; i <= samples; i++) {
      const t = samples ? i / samples : 0;
      if (!canStand(world, { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })) return false;
    }
    return true;
  };
  const nearest = (p: Point) => {
    const origin = index(p),
      column = origin % cols,
      row = Math.floor(origin / cols);
    for (let radius = 0; radius <= 4; radius++) {
      for (let dz = -radius; dz <= radius; dz++)
        for (let dx = -radius; dx <= radius; dx++) {
          const x = column + dx,
            z = row + dz;
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== radius || x < 0 || x >= cols || z < 0 || z >= rows)
            continue;
          const i = z * cols + x;
          if (canStand(world, point(i)) && safeSegment(p, point(i))) return i;
        }
    }
    return -1;
  };
  const start = nearest(from),
    goal = nearest(to);
  if (start < 0 || goal < 0) return null;
  const previous = new Int32Array(size).fill(-1);
  const queue = new Int32Array(size);
  queue[0] = start;
  previous[start] = start;
  let read = 0,
    write = 1;
  while (read < write && previous[goal] === -1) {
    const at = queue[read++],
      col = at % cols,
      row = Math.floor(at / cols);
    const neighbors = [
      col > 0 ? at - 1 : -1,
      col < cols - 1 ? at + 1 : -1,
      row > 0 ? at - cols : -1,
      row < rows - 1 ? at + cols : -1,
    ];
    for (const next of neighbors) {
      if (next < 0 || previous[next] !== -1 || !canStand(world, point(next))) continue;
      previous[next] = at;
      queue[write++] = next;
    }
  }
  if (previous[goal] === -1) return null;
  const path: Point[] = [];
  for (let i = goal; i !== start; i = previous[i]) path.push(point(i));
  path.reverse();
  path.unshift(point(start));
  path.push(to);
  // Keep only turns, preserving collision-safe axis-aligned segments.
  return path.filter(
    (p, i) =>
      i === 0 ||
      i === path.length - 1 ||
      (p.x - path[i - 1].x) * (path[i + 1].z - p.z) !== (p.z - path[i - 1].z) * (path[i + 1].x - p.x),
  );
}
