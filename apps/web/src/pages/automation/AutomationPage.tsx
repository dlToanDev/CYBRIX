import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { apiFetch } from '../../api/client';
import type { Page, ScriptRun } from '../../api/types';
import { DataTable } from '../../components/DataTable';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { formatLocal } from '../../lib/format';
const STATUS = { RUNNING: 'Đang chạy', SUCCEEDED: 'Thành công', FAILED: 'Thất bại', SKIPPED: 'Bỏ qua' };
export function AutomationPage() {
  const [status, setStatus] = useState(''),
    [page, setPage] = useState(1),
    [scriptName, setScriptName] = useState('');
  const q = useQuery({
    queryKey: ['automation', status, scriptName, page],
    queryFn: () =>
      apiFetch<Page<ScriptRun>>(
        `/automation/runs?${new URLSearchParams({ page: String(page), limit: '20', ...(status ? { status } : {}), ...(scriptName ? { scriptName } : {}) })}`,
      ),
    refetchInterval: 15000,
  });
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold">Lịch sử tự động hóa</h1>
      <div className="flex flex-wrap gap-3">
        <label>
          Tên tác vụ
          <input
            className="input"
            value={scriptName}
            onChange={(e) => {
              setScriptName(e.target.value);
              setPage(1);
            }}
          />
        </label>
        <label>
          Trạng thái
          <select
            className="input"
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
        </label>
        <button className="btn-secondary self-end" onClick={() => void q.refetch()}>
          Làm mới
        </button>
      </div>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !q.data.items.length ? (
        <EmptyState message="Chưa có tác vụ khớp bộ lọc" />
      ) : (
        <>
          <DataTable
            caption="Các lần chạy script"
            rows={q.data.items}
            rowKey={(r) => r.id}
            columns={[
              { header: 'Tác vụ', cell: (r) => r.scriptName },
              { header: 'Trạng thái', cell: (r) => STATUS[r.status] },
              { header: 'Bắt đầu', cell: (r) => formatLocal(r.startedAt) },
              { header: 'Kết thúc', cell: (r) => (r.finishedAt ? formatLocal(r.finishedAt) : '—') },
              { header: 'Đã xử lý / lỗi', cell: (r) => `${r.processedCount} / ${r.failedCount}` },
              { header: 'Thông tin', cell: (r) => r.errorSummary ?? '—' },
            ]}
          />
          <div className="flex items-center justify-end gap-3">
            <button className="btn-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
              Trang trước
            </button>
            <span>
              Trang {page} · {q.data.total} lần chạy
            </span>
            <button
              className="btn-secondary"
              disabled={page * 20 >= q.data.total}
              onClick={() => setPage(page + 1)}
            >
              Trang sau
            </button>
          </div>
        </>
      )}
    </section>
  );
}
