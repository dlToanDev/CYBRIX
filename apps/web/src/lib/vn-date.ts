import { APP_TIMEZONE } from './format';

/**
 * Tiện ích ngày lịch `YYYY-MM-DD` theo APP_TIMEZONE (mặc định Asia/Ho_Chi_Minh).
 * Không dùng `new Date('YYYY-MM-DD')`/giờ địa phương của trình duyệt: mọi phép tính là số học lịch thuần UTC,
 * còn việc chuyển sang mốc UTC do API thực hiện (xem docs/api/openapi.yaml#/analytics/overview).
 */
const CALENDAR_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;
export const MAX_RANGE_DAYS = 31;

function dayNumber(value: string): number | null {
  const m = CALENDAR_DATE_RE.exec(value);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const ms = Date.UTC(y, mo - 1, d);
  const back = new Date(ms);
  if (back.getUTCFullYear() !== y || back.getUTCMonth() !== mo - 1 || back.getUTCDate() !== d) return null;
  return ms / DAY_MS;
}

export function isCalendarDate(value: string): boolean {
  return dayNumber(value) !== null;
}

/** Ngày lịch hiện tại tại APP_TIMEZONE, độc lập timezone của trình duyệt. */
export function todayInAppTz(now: Date = new Date()): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: APP_TIMEZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}`;
}

/** Số ngày lịch tính cả hai đầu: 2026-11-20..2026-11-20 → 1. */
export function inclusiveDays(from: string, to: string): number | null {
  const a = dayNumber(from);
  const b = dayNumber(to);
  return a === null || b === null ? null : b - a + 1;
}

/**
 * Kiểm tra khoảng "Từ ngày"–"Đến ngày" giống API: ngày hợp lệ, từ ≤ đến, tối đa 31 ngày lịch.
 * Chỉ nhập "Từ ngày" → tính tới hôm nay; chỉ nhập "Đến ngày" → API lấy 7 ngày kết thúc ở ngày đó.
 */
export function validateDateRange(from: string, to: string, now: Date = new Date()): string | null {
  if (from && !isCalendarDate(from)) return 'Từ ngày không hợp lệ';
  if (to && !isCalendarDate(to)) return 'Đến ngày không hợp lệ';
  if (!from) return null;
  const end = to || todayInAppTz(now);
  const days = inclusiveDays(from, end)!;
  if (days < 1) return to ? 'Từ ngày phải nhỏ hơn hoặc bằng Đến ngày' : 'Từ ngày không được sau hôm nay';
  if (days > MAX_RANGE_DAYS) return `Khoảng thời gian tối đa là ${MAX_RANGE_DAYS} ngày`;
  return null;
}
