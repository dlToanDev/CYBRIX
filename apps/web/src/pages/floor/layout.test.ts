import type { FloorZone } from '../../api/types';
import { moveStation, resizeLayout, roomLayout } from './layout';

const zone: FloorZone = {
  id: 'z',
  name: 'Phòng',
  code: 'Z1',
  stations: ['a', 'b', 'c'].map((id) => ({
    id,
    name: id,
    code: id,
    maintenanceStatus: 'NORMAL',
    seat: null,
    session: null,
  })),
};

it('keeps saved gaps and places a newly added machine in the first free cell', () => {
  const layout = roomLayout({
    ...zone,
    floorLayout: {
      columns: 4,
      rows: 1,
      placements: [
        { stationId: 'a', row: 0, column: 3 },
        { stationId: 'b', row: 0, column: 1 },
      ],
    },
  });
  expect(layout.rows).toBe(1);
  expect(layout.placements).toEqual([
    { stationId: 'a', row: 0, column: 3 },
    { stationId: 'b', row: 0, column: 1 },
    { stationId: 'c', row: 0, column: 0 },
  ]);
});

it('moves to an empty cell and swaps two occupied cells without losing either machine', () => {
  const layout = roomLayout(zone);
  const moved = moveStation(layout, 'a', 1, 2);
  expect(moved.placements.find((p) => p.stationId === 'a')).toEqual({ stationId: 'a', row: 1, column: 2 });
  const swapped = moveStation(layout, 'a', 0, 1);
  expect(swapped.placements.slice(0, 2)).toEqual([
    { stationId: 'a', row: 0, column: 1 },
    { stationId: 'b', row: 0, column: 0 },
  ]);
  expect(layout.placements[0].column).toBe(0);
});

it('preserves every machine on resize and refuses dimensions too small for the room', () => {
  const resized = resizeLayout(roomLayout(zone), 1, 3)!;
  expect(new Set(resized.placements.map((p) => `${p.row}:${p.column}`)).size).toBe(3);
  expect(resized.placements.every((p) => p.column === 0 && p.row < 3)).toBe(true);
  expect(resizeLayout(resized, 1, 2)).toBeNull();
});
