import clsx from 'clsx';
import { formatVnd } from '../lib/format';

export function MoneyText({ vnd, className }: { vnd: number; className?: string }) {
  return (
    <span className={clsx('font-mono font-semibold tabular-nums text-slate-900 dark:text-white', className)}>
      {formatVnd(vnd)}
    </span>
  );
}
