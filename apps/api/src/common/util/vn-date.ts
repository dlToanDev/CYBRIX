/**
 * Ngày lịch theo giờ Việt Nam (Asia/Ho_Chi_Minh, UTC+07:00, không có DST từ 1975).
 * Tính toán thuần UTC nên không phụ thuộc TZ của máy chủ.
 */
export const VN_TIMEZONE = 'Asia/Ho_Chi_Minh';
export const VN_UTC_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

export const CALENDAR_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "YYYY-MM-DD" hợp lệ (kể cả năm nhuận) → mốc UTC 00:00 của ngày đó; sai → null. */
function calendarDateUtcMs(value: string): number | null {
  const m = CALENDAR_DATE_RE.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return ms;
}

export function isCalendarDate(value: string): boolean {
  return calendarDateUtcMs(value) !== null;
}

/** 00:00 giờ VN của ngày `YYYY-MM-DD`, dạng Date UTC. Ví dụ 2026-11-20 → 2026-11-19T17:00:00.000Z. */
export function vnDayStart(value: string): Date {
  const ms = calendarDateUtcMs(value);
  if (ms === null) throw new RangeError(`Invalid calendar date: ${value}`);
  return new Date(ms - VN_UTC_OFFSET_MS);
}

/** 00:00 giờ VN của ngày kế tiếp — dùng làm cận trên loại trừ của ngày `value`. */
export function vnNextDayStart(value: string): Date {
  return new Date(vnDayStart(value).getTime() + DAY_MS);
}

/**
 * Khoảng nửa mở [from, to) theo ngày lịch VN: cả hai ngày đều được bao gồm trọn vẹn.
 * 2026-11-20..2026-11-20 → [2026-11-19T17:00Z, 2026-11-20T17:00Z).
 */
export function vnDateRange(fromDate: string, toDate: string): { from: Date; to: Date } {
  return { from: vnDayStart(fromDate), to: vnNextDayStart(toDate) };
}
