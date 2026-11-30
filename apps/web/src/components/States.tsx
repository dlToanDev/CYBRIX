import { AlertTriangle, Inbox, Loader2, RefreshCw } from 'lucide-react';
import { ApiError } from '../api/client';

export function LoadingState() {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      <Loader2 className="h-6 w-6 text-blue-600 animate-spin dark:text-blue-400" />
      <p className="mt-2.5 text-xs font-medium text-slate-600 dark:text-zinc-400">Đang tải…</p>
    </div>
  );
}

export function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-12 text-center dark:border-white/[0.08]">
      <div className="mb-2.5 flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-400 dark:bg-zinc-800/60 dark:text-zinc-500">
        <Inbox className="h-5 w-5" />
      </div>
      <p className="text-xs font-medium text-slate-600 dark:text-zinc-400">{message}</p>
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const e = error instanceof ApiError ? error : null;
  return (
    <div
      role="alert"
      className="rounded-xl border border-rose-200/80 bg-rose-50/70 p-4 shadow-2xs dark:border-rose-900/40 dark:bg-rose-950/20"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-rose-100 text-rose-600 dark:bg-rose-900/40 dark:text-rose-400">
          <AlertTriangle className="h-4 w-4" />
        </div>
        <div className="flex-1">
          <h3 className="text-xs font-semibold text-rose-900 dark:text-rose-200">
            {e?.message ?? 'Đã có lỗi xảy ra'}
          </h3>
          {e?.requestId && (
            <div className="mt-1 font-mono text-xs text-rose-600 dark:text-rose-400">
              Mã yêu cầu: {e.requestId}
            </div>
          )}
          {onRetry && (
            <button
              type="button"
              className="btn-secondary mt-2.5 !text-xs !py-1 !px-2.5"
              onClick={onRetry}
            >
              <RefreshCw className="h-3 w-3" />
              <span>Thử lại</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
