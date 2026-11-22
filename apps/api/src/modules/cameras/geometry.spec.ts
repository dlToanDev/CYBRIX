import { validPolygon } from './geometry';
describe('normalized seat ROI', () => {
  it('accepts a rectangle', () =>
    expect(
      validPolygon([
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]),
    ).toBe(true));
  it.each([
    [
      [0, 0],
      [1, 1],
    ],
    [
      [0, 0],
      [1.5, 0],
      [0, 1],
    ],
    [
      [0, 0],
      [1, 1],
      [0, 1],
      [1, 0],
    ],
    [
      [0, 0],
      [0.5, 0.5],
      [1, 1],
    ],
    [
      [0, 0],
      [1, 0],
      [1, 0],
      [0, 1],
    ],
  ])('rejects malformed or degenerate polygon %j', (...points) => expect(validPolygon(points)).toBe(false));
});
