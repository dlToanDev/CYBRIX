export const APP_TIMEZONE = import.meta.env?.VITE_APP_TIMEZONE ?? 'Asia/Ho_Chi_Minh';

const numberVi = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 });

/** 15000 → "15.000 ₫" (VND số nguyên). */
export function formatVnd(vnd: number): string {
  return `${numberVi.format(vnd)} ₫`;
}

const dateParts = new Intl.DateTimeFormat('en-GB', {
  timeZone: APP_TIMEZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** ISO UTC → "dd/MM/yyyy HH:mm" theo APP_TIMEZONE; null → "—". */
export function formatLocal(isoUtc: string | null | undefined): string {
  if (!isoUtc) return '—';
  const p = Object.fromEntries(dateParts.formatToParts(new Date(isoUtc)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
}

/** 5400 → "1 giờ 30 phút"; < 1 giờ → "N phút". */
export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return h > 0 ? `${h} giờ ${m} phút` : `${m} phút`;
}
