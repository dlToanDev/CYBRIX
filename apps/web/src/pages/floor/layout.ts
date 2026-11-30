import type { FloorLayout, FloorZone } from '../../api/types';

/** Fill unplaced/new machines without changing saved positions or collapsing aisles. */
export function roomLayout(zone: FloorZone): FloorLayout {
  const saved = zone.floorLayout;
  const columns = Math.min(20, Math.max(1, saved?.columns ?? 6));
  const rows = Math.min(100, Math.max(1, saved?.rows ?? 3, Math.ceil(zone.stations.length / columns)));
  const members = new Set(zone.stations.map((s) => s.id));
  const placed = new Set<string>();
  const cells = new Set<number>();
  const placements: FloorLayout['placements'] = [];
  for (const p of saved?.placements ?? []) {
    const cell = p.row * columns + p.column;
    if (
      !members.has(p.stationId) ||
      placed.has(p.stationId) ||
      cells.has(cell) ||
      p.row < 0 ||
      p.row >= rows ||
      p.column < 0 ||
      p.column >= columns
    )
      continue;
    placed.add(p.stationId);
    cells.add(cell);
    placements.push({ ...p });
  }
  let next = 0;
  for (const s of zone.stations) {
    if (placed.has(s.id)) continue;
    while (cells.has(next)) next++;
    placements.push({ stationId: s.id, row: Math.floor(next / columns), column: next % columns });
    cells.add(next++);
  }
  return { columns, rows, placements };
}

export function resizeLayout(layout: FloorLayout, columns: number, rows: number): FloorLayout | null {
  if (layout.placements.length > columns * rows) return null;
  const kept = layout.placements.filter((p) => p.row < rows && p.column < columns);
  const ids = new Set(kept.map((p) => p.stationId));
  const occupied = new Set(kept.map((p) => p.row * columns + p.column));
  let cell = 0;
  for (const p of layout.placements) {
    if (ids.has(p.stationId)) continue;
    while (occupied.has(cell)) cell++;
    kept.push({ stationId: p.stationId, row: Math.floor(cell / columns), column: cell % columns });
    occupied.add(cell++);
  }
  return { columns, rows, placements: kept };
}

export function moveStation(
  layout: FloorLayout,
  stationId: string,
  row: number,
  column: number,
): FloorLayout {
  const source = layout.placements.find((p) => p.stationId === stationId);
  if (!source || row < 0 || row >= layout.rows || column < 0 || column >= layout.columns) return layout;
  return {
    ...layout,
    placements: layout.placements.map((p) =>
      p.stationId === stationId
        ? { ...p, row, column }
        : p.row === row && p.column === column
          ? { ...p, row: source.row, column: source.column }
          : p,
    ),
  };
}
