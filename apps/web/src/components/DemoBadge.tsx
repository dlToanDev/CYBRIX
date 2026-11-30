import { Sparkles } from 'lucide-react';

export function DemoBadge() {
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md bg-purple-500/10 px-2 py-0.5 text-xs font-semibold text-purple-700 ring-1 ring-inset ring-purple-500/20 dark:bg-purple-500/15 dark:text-purple-300 dark:ring-purple-500/30"
      title="Dữ liệu mô phỏng phục vụ demo"
    >
      <Sparkles className="h-3 w-3 text-purple-600 dark:text-purple-400" />
      <span>Dữ liệu demo</span>
    </span>
  );
}
