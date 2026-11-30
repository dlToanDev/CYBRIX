import { canStand, roomWorld, walkingPath, type RoomZone } from './room-world';

const zone: RoomZone = {
  code: 'STD',
  name: 'Gaming',
  columns: 6,
  rows: 4,
  stations: Array.from({ length: 24 }, (_, i) => ({
    code: `PC-${i + 1}`,
    name: 'Máy',
    row: Math.floor(i / 6),
    column: i % 6,
    available: true,
    maintenance: false,
  })),
};

it('preserves room placement and leaves the entrance outside the furniture', () => {
  const world = roomWorld(zone);
  expect(world.stations[6].x).toBe(world.stations[0].x);
  expect(world.stations[6].z).toBeGreaterThan(world.stations[0].z);
  expect(canStand(world, world.entrance)).toBe(true);
  expect(canStand(world, world.stations[0])).toBe(false);
});

it('routes from the entrance to every real machine without crossing desks or chairs', () => {
  const world = roomWorld(zone);
  for (const station of world.stations) {
    const to = { x: station.x, z: station.z + 2.05 };
    const path = walkingPath(world, world.entrance, to);
    expect(path).not.toBeNull();
    let previous = world.entrance;
    for (const point of path!) {
      for (let i = 0; i <= 20; i++)
        expect(
          canStand(world, {
            x: previous.x + ((point.x - previous.x) * i) / 20,
            z: previous.z + ((point.z - previous.z) * i) / 20,
          }),
        ).toBe(true);
      previous = point;
    }
    expect(previous).toEqual(to);
  }
});

it('rejects clicks inside furniture or outside the room and respects sparse saved layouts', () => {
  const world = roomWorld({ ...zone, stations: [zone.stations[0], zone.stations[23]] });
  expect(walkingPath(world, world.entrance, world.stations[0])).toBeNull();
  expect(walkingPath(world, world.entrance, { x: -100, z: 0 })).toBeNull();
  expect(world.stations[1]).toMatchObject({ row: 3, column: 5 });
  expect(canStand(world, { x: 2.6, z: 0 })).toBe(true);
});
