export interface Announcement {
  id: string;
  title: string;
  content: string;
  enabled: boolean;
  startsAt: string | null;
  endsAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export function announcementStatus(item: Announcement, now = Date.now()) {
  if (!item.enabled) return 'Đã tắt';
  if (item.endsAt && Date.parse(item.endsAt) <= now) return 'Đã hết hạn';
  if (item.startsAt && Date.parse(item.startsAt) > now) return 'Đã lên lịch';
  return 'Đang hiển thị';
}

export function scheduleInput(iso: string | null | undefined) {
  if (!iso) return '';
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(new Date(iso))
      .map((p) => [p.type, p.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export const scheduleIso = (value: string) => (value ? new Date(`${value}:00+07:00`).toISOString() : null);
