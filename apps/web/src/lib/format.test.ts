import { formatLocal, formatVnd } from './format';

describe('format', () => {
  it('formatVnd 15000 → "15.000 ₫"', () => {
    expect(formatVnd(15000)).toBe('15.000 ₫');
    expect(formatVnd(0)).toBe('0 ₫');
    expect(formatVnd(1234567)).toBe('1.234.567 ₫');
  });

  it('formatLocal hiển thị theo Asia/Ho_Chi_Minh (UTC+7)', () => {
    expect(formatLocal('2026-11-22T03:00:00Z')).toBe('22/11/2026 10:00');
  });

  it('formatLocal trả "—" khi null', () => {
    expect(formatLocal(null)).toBe('—');
  });
});
