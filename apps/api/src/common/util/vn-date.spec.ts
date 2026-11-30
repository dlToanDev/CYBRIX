import { isCalendarDate, vnDateRange, vnDayStart, vnNextDayStart } from './vn-date';

describe('vn-date', () => {
  it('một ngày 2026-11-20 → [2026-11-19T17:00Z, 2026-11-20T17:00Z)', () => {
    const r = vnDateRange('2026-11-20', '2026-11-20');
    expect(r.from.toISOString()).toBe('2026-11-19T17:00:00.000Z');
    expect(r.to.toISOString()).toBe('2026-11-20T17:00:00.000Z');
  });

  it('nhiều ngày, chuyển tháng và chuyển năm', () => {
    expect(vnDateRange('2026-11-29', '2026-12-02')).toEqual({
      from: new Date('2026-11-28T17:00:00.000Z'),
      to: new Date('2026-12-02T17:00:00.000Z'),
    });
    expect(vnNextDayStart('2026-12-31').toISOString()).toBe('2026-12-31T17:00:00.000Z');
    expect(vnDayStart('2027-01-01').toISOString()).toBe('2026-12-31T17:00:00.000Z');
    expect(vnNextDayStart('2028-02-28').toISOString()).toBe('2028-02-28T17:00:00.000Z');
    expect(vnNextDayStart('2028-02-29').toISOString()).toBe('2028-02-29T17:00:00.000Z');
  });

  it('không phụ thuộc TZ tiến trình', () => {
    const prev = process.env.TZ;
    try {
      for (const tz of ['America/Los_Angeles', 'Pacific/Kiritimati', 'UTC']) {
        process.env.TZ = tz;
        expect(vnDayStart('2026-11-20').toISOString()).toBe('2026-11-19T17:00:00.000Z');
      }
    } finally {
      process.env.TZ = prev;
    }
  });

  it('từ chối ngày không hợp lệ', () => {
    for (const bad of ['2026-02-30', '2026-13-01', '2026-11-31', '2027-02-29', '20261120', '2026-1-2', ''])
      expect(isCalendarDate(bad)).toBe(false);
    expect(isCalendarDate('2028-02-29')).toBe(true);
    expect(() => vnDayStart('2026-02-30')).toThrow(RangeError);
  });
});
