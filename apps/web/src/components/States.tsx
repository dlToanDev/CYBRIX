import { ApiError } from '../api/client';

export function LoadingState() {
  return <p className="py-8 text-center text-slate-500">Đang tải…</p>;
}

export function EmptyState({ message }: { message: string }) {
  return <p className="py-8 text-center text-slate-500">{message}</p>;
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const e = error instanceof ApiError ? error : null;
  return (
    <div role="alert" className="rounded-md border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
      <p>{e?.message ?? 'Đã có lỗi xảy ra'}</p>
      {e?.requestId && <p className="mt-1 text-xs text-rose-600">Mã yêu cầu: {e.requestId}</p>}
      {onRetry && (
        <button type="button" className="btn-secondary mt-3" onClick={onRetry}>
          Thử lại
        </button>
      )}
    </div>
  );
}
