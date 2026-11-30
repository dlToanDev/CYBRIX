import { afterEach, describe, expect, it } from 'vitest';
import { inclusiveDays, isCalendarDate, todayInAppTz, validateDateRange } from './vn-date';

const originalTz = process.env.TZ;
afterEach(() => {
  process.env.TZ = originalTz;
});

describe('vn-date (web)', () => {
  it('ngày hôm nay theo giờ VN, độc lập timezone trình duyệt', () => {
    // 2026-11-20T17:30Z = 00:30 ngày 21/11 tại VN nhưng vẫn là 20/11 ở Los Angeles/UTC
    const instant = new Date('2026-11-20T17:30:00.000Z');
    for (const tz of ['America/Los_Angeles', 'UTC', 'Asia/Ho_Chi_Minh', 'Pacific/Kiritimati']) {
      process.env.TZ = tz;
      expect(todayInAppTz(instant)).toBe('2026-11-21');
    }
  });

  it('đếm ngày lịch gồm hai đầu, qua tháng/năm', () => {
    expect(inclusiveDays('2026-11-20', '2026-11-20')).toBe(1);
    expect(inclusiveDays('2026-11-29', '2026-12-02')).toBe(4);
    expect(inclusiveDays('2026-12-31', '2027-01-01')).toBe(2);
    expect(inclusiveDays('2028-02-28', '2028-03-01')).toBe(3);
  });

  it('kiểm tra ngày không hợp lệ', () => {
    expect(isCalendarDate('2026-02-30')).toBe(false);
    expect(isCalendarDate('2028-02-29')).toBe(true);
    expect(validateDateRange('2026-02-30', '')).toBe('Từ ngày không hợp lệ');
    expect(validateDateRange('', '2026-13-01')).toBe('Đến ngày không hợp lệ');
  });

  it('từ > đến, giới hạn 31 ngày, chỉ nhập một đầu', () => {
    const now = new Date('2026-11-30T05:00:00.000Z');
    expect(validateDateRange('2026-11-21', '2026-11-20', now)).toBe('Từ ngày phải nhỏ hơn hoặc bằng Đến ngày');
    expect(validateDateRange('2026-11-01', '2026-12-01', now)).toBeNull(); // 31 ngày
    expect(validateDateRange('2026-11-01', '2026-12-02', now)).toBe('Khoảng thời gian tối đa là 31 ngày');
    expect(validateDateRange('', '', now)).toBeNull();
    expect(validateDateRange('', '2026-01-01', now)).toBeNull(); // API lấy 7 ngày kết thúc ở ngày đó
    expect(validateDateRange('2026-10-31', '', now)).toBeNull(); // 31 ngày tới hôm nay
    expect(validateDateRange('2026-10-30', '', now)).toBe('Khoảng thời gian tối đa là 31 ngày');
    expect(validateDateRange('2026-12-01', '', now)).toBe('Từ ngày không được sau hôm nay');
  });
});
