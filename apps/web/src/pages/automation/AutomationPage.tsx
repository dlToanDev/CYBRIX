import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Cpu,
  RefreshCw,
} from 'lucide-react';
import { useState } from 'react';
import { apiFetch } from '../../api/client';
import type { Page, ScriptRun } from '../../api/types';
import { DataTable } from '../../components/DataTable';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { formatLocal } from '../../lib/format';

const STATUS: Record<string, string> = {
  RUNNING: 'Đang chạy',
  SUCCEEDED: 'Thành công',
  FAILED: 'Thất bại',
  SKIPPED: 'Bỏ qua',
};

const STATUS_TONES: Record<string, string> = {
  RUNNING: 'bg-blue-500/10 text-blue-400 ring-1 ring-inset ring-blue-500/20',
  SUCCEEDED: 'bg-emerald-500/10 text-emerald-400 ring-1 ring-inset ring-emerald-500/20',
  FAILED: 'bg-rose-500/10 text-rose-400 ring-1 ring-inset ring-rose-500/20',
  SKIPPED: 'bg-zinc-500/10 text-zinc-400 ring-1 ring-inset ring-zinc-500/20',
};

export function AutomationPage() {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [scriptName, setScriptName] = useState('');

  const q = useQuery({
    queryKey: ['automation', status, scriptName, page],
    queryFn: () =>
      apiFetch<Page<ScriptRun>>(
        `/automation/runs?${new URLSearchParams({
          page: String(page),
          limit: '20',
          ...(status ? { status } : {}),
          ...(scriptName ? { scriptName } : {}),
        })}`,
      ),
    refetchInterval: 15000,
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="workspace-heading">
            Lịch sử tự động hóa
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Nhật ký thực thi các cron script, tác vụ định kỳ và kiểm tra hệ thống
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-sm dark:border-white/[0.07] dark:bg-[var(--surface)]">
        <div className="flex flex-wrap items-end gap-3 text-xs">
          <div>
            <label className="label">
              Tên tác vụ
            </label>
            <input
              className="input !py-1.5 !text-xs font-mono"
              placeholder="VD: seat-sync, cleanup"
              value={scriptName}
              onChange={(e) => {
                setScriptName(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <div>
            <label className="label">
              Trạng thái
            </label>
            <select
              className="input !py-1.5 !text-xs"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Tất cả</option>
              {Object.entries(STATUS).map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            className="btn-secondary !py-1.5 !text-xs"
            onClick={() => void q.refetch()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Làm mới</span>
          </button>
        </div>
      </div>

      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !q.data.items.length ? (
        <EmptyState message="Chưa có tác vụ khớp bộ lọc" />
      ) : (
        <div className="space-y-4">
          <DataTable
            caption="Các lần chạy script"
            rows={q.data.items}
            rowKey={(r) => r.id}
            columns={[
              {
                header: 'Tác vụ',
                cell: (r) => (
                  <span className="flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-900 dark:text-white">
                    <Cpu className="h-3.5 w-3.5 text-blue-500" />
                    {r.scriptName}
                  </span>
                ),
              },
              {
                header: 'Trạng thái',
                cell: (r) => (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
                      STATUS_TONES[r.status] ?? 'bg-zinc-500/10 text-zinc-400 ring-zinc-500/20'
                    }`}
                  >
                    {STATUS[r.status]}
                  </span>
                ),
              },
              {
                header: 'Bắt đầu',
                cell: (r) => (
                  <span className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                    {formatLocal(r.startedAt)}
                  </span>
                ),
              },
              {
                header: 'Kết thúc',
                cell: (r) => (
                  <span className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                    {r.finishedAt ? formatLocal(r.finishedAt) : '—'}
                  </span>
                ),
              },
              {
                header: 'Đã xử lý / lỗi',
                cell: (r) => (
                  <span className="font-mono text-xs font-semibold">
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {r.processedCount}
                    </span>
                    <span className="text-slate-400 dark:text-zinc-500"> / </span>
                    <span
                      className={
                        r.failedCount > 0
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-slate-500 dark:text-zinc-400'
                      }
                    >
                      {r.failedCount}
                    </span>
                  </span>
                ),
              },
              {
                header: 'Thông tin',
                cell: (r) => (
                  <span className="text-xs text-slate-500 dark:text-zinc-400">
                    {r.errorSummary ?? '—'}
                  </span>
                ),
              },
            ]}
          />

          <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white px-4 py-2.5 text-xs dark:border-white/[0.07] dark:bg-[var(--surface)]">
            <span className="text-slate-500 dark:text-zinc-400">
              Trang {page} · {q.data.total} lần chạy
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="btn-secondary !py-1 !px-2.5 text-xs"
                disabled={page === 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Trang trước</span>
              </button>
              <button
                type="button"
                className="btn-secondary !py-1 !px-2.5 text-xs"
                disabled={page * 20 >= q.data.total}
                onClick={() => setPage(page + 1)}
              >
                <span>Trang sau</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
