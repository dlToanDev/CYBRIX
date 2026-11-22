import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { apiFetch } from '../../api/client';
import { DataTable } from '../../components/DataTable';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { StatusBadge } from '../../components/StatusBadge';
import { formatLocal } from '../../lib/format';
import { AlertDetailDrawer, SecurityAlert } from './AlertDetailDrawer';

interface EventItem {
  eventId: string;
  eventType: string;
  occurredAt: string;
  severity: string;
  source: string;
  metadata: unknown;
}

export function SecurityPage() {
  const [tab, setTab] = useState<'alerts' | 'events'>('alerts');

  // Alerts state
  const [alertStatus, setAlertStatus] = useState<string>('');
  const [alertCategory, setAlertCategory] = useState<string>('');
  const [alertSeverity, setAlertSeverity] = useState<string>('');
  const [selectedAlert, setSelectedAlert] = useState<SecurityAlert | null>(null);

  // Events state
  const [eventType, setType] = useState('');
  const [cursor, setCursor] = useState('');
  const [previous, setPrevious] = useState<string[]>([]);

  // Query alerts
  const alertsQuery = useQuery({
    queryKey: ['security-alerts', alertStatus, alertCategory, alertSeverity],
    queryFn: () => {
      const p = new URLSearchParams();
      if (alertStatus) p.set('status', alertStatus);
      if (alertCategory) p.set('category', alertCategory);
      if (alertSeverity) p.set('severity', alertSeverity);
      p.set('limit', '50');
      return apiFetch<{ items: SecurityAlert[]; total: number }>(`/security-alerts?${p}`);
    },
    enabled: tab === 'alerts',
  });

  // Query events
  const eventsQuery = useQuery({
    queryKey: ['events', eventType, cursor],
    queryFn: () => {
      const p = new URLSearchParams({ limit: '30' });
      if (eventType) p.set('eventType', eventType);
      if (cursor) p.set('cursor', cursor);
      return apiFetch<{ items: EventItem[]; nextCursor: string | null }>(`/events?${p}`);
    },
    enabled: tab === 'events',
  });

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">An ninh và Cảnh báo</h1>
        <div className="flex gap-2">
          <button
            type="button"
            className={`btn-${tab === 'alerts' ? 'primary' : 'secondary'} text-sm`}
            onClick={() => setTab('alerts')}
          >
            Cảnh báo ({alertsQuery.data?.total ?? 0})
          </button>
          <button
            type="button"
            className={`btn-${tab === 'events' ? 'primary' : 'secondary'} text-sm`}
            onClick={() => setTab('events')}
          >
            Nhật ký sự kiện
          </button>
        </div>
      </div>

      {tab === 'alerts' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500">Trạng thái:</span>
              <select
                className="input py-1 text-xs"
                value={alertStatus}
                onChange={(e) => setAlertStatus(e.target.value)}
              >
                <option value="">Tất cả</option>
                <option value="OPEN">Chưa xử lý (OPEN)</option>
                <option value="INVESTIGATING">Đang điều tra</option>
                <option value="RESOLVED">Đã giải quyết</option>
                <option value="FALSE_POSITIVE">Báo động giả</option>
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500">Danh mục:</span>
              <select
                className="input py-1 text-xs"
                value={alertCategory}
                onChange={(e) => setAlertCategory(e.target.value)}
              >
                <option value="">Tất cả</option>
                <option value="SECURITY">Bảo mật (SECURITY)</option>
                <option value="OPERATIONAL">Vận hành (OPERATIONAL)</option>
              </select>
            </label>

            <label className="flex items-center gap-1.5 text-xs">
              <span className="text-slate-500">Mức độ:</span>
              <select
                className="input py-1 text-xs"
                value={alertSeverity}
                onChange={(e) => setAlertSeverity(e.target.value)}
              >
                <option value="">Tất cả</option>
                <option value="INFO">INFO</option>
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="CRITICAL">CRITICAL</option>
              </select>
            </label>
          </div>

          {alertsQuery.isPending ? (
            <LoadingState />
          ) : alertsQuery.isError ? (
            <ErrorState error={alertsQuery.error} onRetry={() => void alertsQuery.refetch()} />
          ) : !alertsQuery.data.items.length ? (
            <EmptyState message="Chưa có cảnh báo nào khớp bộ lọc" />
          ) : (
            <DataTable
              caption="Danh sách cảnh báo an ninh và vận hành"
              rows={alertsQuery.data.items}
              rowKey={(a) => a.id}
              columns={[
                { header: 'Thời gian', cell: (a) => formatLocal(a.createdAt) },
                {
                  header: 'Tiêu đề',
                  cell: (a) => <span className="font-medium text-slate-800">{a.summary}</span>,
                },
                {
                  header: 'Danh mục',
                  cell: (a) => (
                    <span
                      className={`rounded px-1.5 py-0.5 text-xs font-semibold ${
                        a.category === 'SECURITY'
                          ? 'bg-purple-100 text-purple-800'
                          : 'bg-blue-100 text-blue-800'
                      }`}
                    >
                      {a.category}
                    </span>
                  ),
                },
                { header: 'Mức độ', cell: (a) => a.severity },
                { header: 'Trạng thái', cell: (a) => <StatusBadge status={a.status} /> },
                {
                  header: 'Thao tác',
                  cell: (a) => (
                    <button
                      type="button"
                      className="btn-secondary py-1 text-xs"
                      onClick={() => setSelectedAlert(a)}
                    >
                      Chi tiết
                    </button>
                  ),
                },
              ]}
            />
          )}

          {selectedAlert && (
            <AlertDetailDrawer
              alert={selectedAlert}
              onClose={() => setSelectedAlert(null)}
              onStatusUpdated={() => void alertsQuery.refetch()}
            />
          )}
        </div>
      )}

      {tab === 'events' && (
        <div className="space-y-4">
          <label className="block text-xs">
            <span className="text-slate-500">Loại sự kiện:</span>
            <input
              className="input mt-1 max-w-sm text-xs"
              placeholder="Ví dụ: AUTH_LOGIN_FAILED"
              value={eventType}
              onChange={(e) => {
                setType(e.target.value.toUpperCase());
                setCursor('');
                setPrevious([]);
              }}
            />
          </label>

          {eventsQuery.isPending ? (
            <LoadingState />
          ) : eventsQuery.isError ? (
            <ErrorState error={eventsQuery.error} onRetry={() => void eventsQuery.refetch()} />
          ) : !eventsQuery.data.items.length ? (
            <EmptyState message="Chưa có sự kiện khớp bộ lọc" />
          ) : (
            <>
              <DataTable
                caption="Sự kiện hệ thống"
                rows={eventsQuery.data.items}
                rowKey={(e) => e.eventId}
                columns={[
                  { header: 'Thời gian', cell: (e) => formatLocal(e.occurredAt) },
                  { header: 'Loại', cell: (e) => e.eventType },
                  { header: 'Mức độ', cell: (e) => e.severity },
                  {
                    header: 'Nguồn',
                    cell: (e) => (e.source === 'SIMULATED' ? 'SIMULATED · DEMO' : e.source),
                  },
                  {
                    header: 'Metadata',
                    cell: (e) => (
                      <span className="font-mono text-xs text-slate-500">
                        {JSON.stringify(e.metadata || {})}
                      </span>
                    ),
                  },
                ]}
              />

              <div className="flex gap-2">
                {previous.length > 0 && (
                  <button
                    type="button"
                    className="btn-secondary text-xs"
                    onClick={() => {
                      const prev = [...previous];
                      const last = prev.pop() ?? '';
                      setPrevious(prev);
                      setCursor(last);
                    }}
                  >
                    Trang trước
                  </button>
                )}
                {eventsQuery.data.nextCursor && (
                  <button
                    type="button"
                    className="btn-secondary text-xs"
                    onClick={() => {
                      setPrevious([...previous, cursor]);
                      setCursor(eventsQuery.data.nextCursor ?? '');
                    }}
                  >
                    Tải thêm
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}
