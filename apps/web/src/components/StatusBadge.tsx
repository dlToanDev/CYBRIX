import clsx from 'clsx';

const TONES: Record<string, string> = {
  ACTIVE: 'bg-emerald-100 text-emerald-800',
  LOCKED: 'bg-rose-100 text-rose-800',
  AVAILABLE: 'bg-emerald-100 text-emerald-800',
  IN_USE: 'bg-sky-100 text-sky-800',
  PAUSED: 'bg-amber-100 text-amber-800',
  MAINTENANCE: 'bg-slate-200 text-slate-700',
  ENDED: 'bg-slate-100 text-slate-600',
};
const LABELS: Record<string, string> = {
  ACTIVE: 'Hoạt động',
  LOCKED: 'Đã khóa',
  AVAILABLE: 'Trống',
  IN_USE: 'Đang dùng',
  PAUSED: 'Tạm dừng',
  MAINTENANCE: 'Bảo trì',
  ENDED: 'Đã kết thúc',
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <span className={clsx('inline-flex rounded-full px-2 py-0.5 text-xs font-medium', TONES[status] ?? 'bg-slate-100 text-slate-700')}>
      {label ?? LABELS[status] ?? status}
    </span>
  );
}
