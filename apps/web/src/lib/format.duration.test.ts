import { formatDuration } from './format';

describe('formatDuration', () => {
  it('5400 → "1 giờ 30 phút"', () => expect(formatDuration(5400)).toBe('1 giờ 30 phút'));
  it('59 → "0 phút"', () => expect(formatDuration(59)).toBe('0 phút'));
  it('3600 → "1 giờ 0 phút"', () => expect(formatDuration(3600)).toBe('1 giờ 0 phút'));
});
