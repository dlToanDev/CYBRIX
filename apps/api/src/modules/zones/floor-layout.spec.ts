import { validateFloorLayout } from './floor-layout';

describe('room layout validation', () => {
  const first = { stationId: 'a', row: 0, column: 0 };
  const second = { stationId: 'b', row: 1, column: 2 };
  const base = { rows: 3, columns: 4, version: 0, placements: [first, second] };

  it('allows aisles and empty rooms', () => {
    expect(() => validateFloorLayout(base, ['a', 'b'])).not.toThrow();
    expect(() => validateFloorLayout({ ...base, placements: [] }, [])).not.toThrow();
  });
  it('rejects overlapping machines', () => {
    expect(() =>
      validateFloorLayout({ ...base, placements: [first, { ...second, row: 0, column: 0 }] }, ['a', 'b']),
    ).toThrow('Hai máy');
  });
  it('rejects a machine from another room and repeated machine IDs', () => {
    expect(() => validateFloorLayout(base, ['a', 'other'])).toThrow('Máy không thuộc khu');
    expect(() => validateFloorLayout({ ...base, placements: [first, first] }, ['a', 'b'])).toThrow(
      'Máy không thuộc khu',
    );
  });
  it('rejects coordinates outside the room', () => {
    expect(() =>
      validateFloorLayout({ ...base, placements: [first, { ...second, column: 4 }] }, ['a', 'b']),
    ).toThrow('ngoài kích thước');
  });
  it('rejects an incomplete snapshot after another admin adds a machine', () => {
    expect(() => validateFloorLayout(base, ['a', 'b', 'new'])).toThrow('Danh sách máy đã thay đổi');
  });
});
