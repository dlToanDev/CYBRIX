import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { apiFetch } from '../../api/client';
import { DataTable } from '../../components/DataTable';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { formatLocal } from '../../lib/format';
interface Event {
  event_id?: string;
  eventId: string;
  eventType: string;
  occurredAt: string;
  severity: string;
  source: string;
  metadata: unknown;
}
export function SecurityPage() {
  const [eventType, setType] = useState(''),
    [cursor, setCursor] = useState(''),
    [previous, setPrevious] = useState<string[]>([]);
  const q = useQuery({
    queryKey: ['events', eventType, cursor],
    queryFn: () =>
      apiFetch<{ items: Event[]; nextCursor: string | null }>(
        `/events?${new URLSearchParams({ limit: '30', ...(eventType ? { eventType } : {}), ...(cursor ? { cursor } : {}) })}`,
      ),
  });
  return (
    <section className="space-y-4">
      <h1 className="text-xl font-semibold">Nhật ký bảo mật và vận hành</h1>
      <label>
        Loại sự kiện
        <input
          className="input max-w-sm"
          placeholder="Ví dụ: SEAT_OCCUPIED_NO_SESSION"
          value={eventType}
          onChange={(e) => {
            setType(e.target.value.toUpperCase());
            setCursor('');
            setPrevious([]);
          }}
        />
      </label>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : !q.data.items.length ? (
        <EmptyState message="Chưa có sự kiện khớp bộ lọc" />
      ) : (
        <DataTable
          caption="Sự kiện hệ thống"
          rows={q.data.items}
          rowKey={(e) => e.eventId}
          columns={[
            { header: 'Thời gian', cell: (e) => formatLocal(e.occurredAt) },
            { header: 'Loại', cell: (e) => e.eventType },
            { header: 'Mức độ', cell: (e) => e.severity },
            { header: 'Nguồn', cell: (e) => (e.source === 'SIMULATED' ? 'SIMULATED · DEMO' : e.source) },
            {
              header: 'Bằng chứng',
              cell: (e) => (
                <pre className="max-w-md whitespace-pre-wrap break-words text-xs">
                  {JSON.stringify(e.metadata, null, 2)}
                </pre>
              ),
            },
          ]}
        />
      )}
      <div className="flex justify-end gap-3">
        <button
          className="btn-secondary"
          disabled={!previous.length}
          onClick={() => {
            setCursor(previous[previous.length - 1]);
            setPrevious(previous.slice(0, -1));
          }}
        >
          Trang trước
        </button>
        <button
          className="btn-secondary"
          disabled={!q.data?.nextCursor}
          onClick={() => {
            setPrevious([...previous, cursor]);
            setCursor(q.data!.nextCursor!);
          }}
        >
          Trang sau
        </button>
      </div>
    </section>
  );
}
