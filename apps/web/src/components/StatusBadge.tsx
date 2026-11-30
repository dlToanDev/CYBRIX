import clsx from 'clsx';

const TONES: Record<string, { bg: string; dot: string }> = {
  ACTIVE: {
    bg: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20',
    dot: 'bg-emerald-500',
  },
  LOCKED: {
    bg: 'bg-rose-500/10 text-rose-700 ring-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400 dark:ring-rose-500/20',
    dot: 'bg-rose-500',
  },
  AVAILABLE: {
    bg: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20',
    dot: 'bg-emerald-500',
  },
  IN_USE: {
    bg: 'bg-blue-500/10 text-blue-700 ring-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400 dark:ring-blue-500/20',
    dot: 'bg-blue-500',
  },
  PAUSED: {
    bg: 'bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/20',
    dot: 'bg-amber-500',
  },
  MAINTENANCE: {
    bg: 'bg-slate-500/10 text-slate-700 ring-slate-500/20 dark:bg-zinc-500/10 dark:text-zinc-400 dark:ring-zinc-500/20',
    dot: 'bg-slate-400 dark:bg-zinc-500',
  },
  ENDED: {
    bg: 'bg-slate-500/10 text-slate-600 ring-slate-500/20 dark:bg-zinc-500/10 dark:text-zinc-400 dark:ring-zinc-500/20',
    dot: 'bg-slate-400 dark:bg-zinc-500',
  },
  OPEN: {
    bg: 'bg-rose-500/10 text-rose-700 ring-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400 dark:ring-rose-500/20',
    dot: 'bg-rose-500',
  },
  INVESTIGATING: {
    bg: 'bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/20',
    dot: 'bg-amber-500',
  },
  RESOLVED: {
    bg: 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20',
    dot: 'bg-emerald-500',
  },
  FALSE_POSITIVE: {
    bg: 'bg-slate-500/10 text-slate-600 ring-slate-500/20 dark:bg-zinc-500/10 dark:text-zinc-400 dark:ring-zinc-500/20',
    dot: 'bg-slate-400 dark:bg-zinc-500',
  },
};

const LABELS: Record<string, string> = {
  ACTIVE: 'Hoạt động',
  LOCKED: 'Đã khóa',
  AVAILABLE: 'Trống',
  IN_USE: 'Đang dùng',
  PAUSED: 'Tạm dừng',
  MAINTENANCE: 'Bảo trì',
  ENDED: 'Đã kết thúc',
  OPEN: 'Chưa xử lý',
  INVESTIGATING: 'Đang điều tra',
  RESOLVED: 'Đã giải quyết',
  FALSE_POSITIVE: 'Báo động giả',
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const tone = TONES[status] ?? {
    bg: 'bg-slate-500/10 text-slate-700 ring-slate-500/20 dark:bg-zinc-500/10 dark:text-zinc-400 dark:ring-zinc-500/20',
    dot: 'bg-slate-400 dark:bg-zinc-500',
  };

  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
        tone.bg,
      )}
    >
      <span className={clsx('h-1.5 w-1.5 rounded-full', tone.dot)} />
      <span>{label ?? LABELS[status] ?? status}</span>
    </span>
  );
}
