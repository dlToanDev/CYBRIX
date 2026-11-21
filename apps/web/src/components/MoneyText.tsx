import { formatVnd } from '../lib/format';

export function MoneyText({ vnd, className }: { vnd: number; className?: string }) {
  return <span className={className ?? 'tabular-nums'}>{formatVnd(vnd)}</span>;
}
