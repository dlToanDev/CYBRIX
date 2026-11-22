type Point = [number, number];
const cross = (a: Point, b: Point, c: Point) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const onSegment = (a: Point, b: Point, p: Point) =>
  Math.abs(cross(a, b, p)) < 1e-10 &&
  p[0] >= Math.min(a[0], b[0]) &&
  p[0] <= Math.max(a[0], b[0]) &&
  p[1] >= Math.min(a[1], b[1]) &&
  p[1] <= Math.max(a[1], b[1]);
function intersects(a: Point, b: Point, c: Point, d: Point) {
  return (
    (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) ||
    onSegment(a, b, c) ||
    onSegment(a, b, d) ||
    onSegment(c, d, a) ||
    onSegment(c, d, b)
  );
}
export function validPolygon(value: unknown): value is Point[] {
  if (!Array.isArray(value) || value.length < 3 || value.length > 20) return false;
  if (
    !value.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        p.every((v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1),
    )
  )
    return false;
  const points = value as Point[];
  if (new Set(points.map((p) => JSON.stringify(p))).size !== points.length) return false;
  let area = 0;
  for (let i = 0; i < points.length; i++) {
    const next = (i + 1) % points.length;
    area += points[i][0] * points[next][1] - points[next][0] * points[i][1];
    for (let j = i + 1; j < points.length; j++) {
      if (j === next || (j + 1) % points.length === i) continue;
      if (intersects(points[i], points[next], points[j], points[(j + 1) % points.length])) return false;
    }
  }
  return Math.abs(area) > 1e-10;
}
