import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  Radio,
  ShieldAlert,
} from 'lucide-react';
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

const SEVERITY_TONES: Record<string, string> = {
  CRITICAL: 'bg-rose-500/10 text-rose-700 ring-rose-500/20 dark:bg-rose-500/10 dark:text-rose-400 dark:ring-rose-500/20',
  HIGH: 'bg-orange-500/10 text-orange-700 ring-orange-500/20 dark:bg-orange-500/10 dark:text-orange-400 dark:ring-orange-500/20',
  MEDIUM: 'bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/20',
  LOW: 'bg-blue-500/10 text-blue-700 ring-blue-500/20 dark:bg-blue-500/10 dark:text-blue-400 dark:ring-blue-500/20',
  INFO: 'bg-slate-500/10 text-slate-700 ring-slate-500/20 dark:bg-zinc-500/10 dark:text-zinc-400 dark:ring-zinc-500/20',
};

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
    <section className="space-y-5">
      {/* Page Title & Navigation Tabs */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="workspace-heading">
            An ninh và Cảnh báo
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Trung tâm bảo mật SOC: Giám sát bất thường, gian lận và sự kiện an ninh
          </p>
        </div>

        {/* Tab switch buttons */}
        <div className="flex items-center gap-1 rounded-lg border border-slate-200/80 bg-slate-100/70 p-0.5 dark:border-white/[0.07] dark:bg-zinc-900/60">
          <button
            type="button"
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              tab === 'alerts'
                ? 'bg-white text-blue-600 shadow-2xs dark:bg-zinc-800 dark:text-blue-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
            onClick={() => setTab('alerts')}
          >
            <ShieldAlert className="h-3 w-3 text-rose-500" />
            <span>Cảnh báo ({alertsQuery.data?.total ?? 0})</span>
          </button>
          <button
            type="button"
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
              tab === 'events'
                ? 'bg-white text-blue-600 shadow-2xs dark:bg-zinc-800 dark:text-blue-400'
                : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
            onClick={() => setTab('events')}
          >
            <Radio className="h-3 w-3 text-cyan-500" />
            <span>Nhật ký sự kiện</span>
          </button>
        </div>
      </div>

      {/* Tab: Alerts */}
      {tab === 'alerts' && (
        <div className="space-y-4">
          {/* Filters Card */}
          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-white/[0.07] dark:bg-[var(--surface)]">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                <span>Trạng thái:</span>
                <select
                  className="input !py-1 !px-2 !text-xs !w-auto"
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

              <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                <span>Danh mục:</span>
                <select
                  className="input !py-1 !px-2 !text-xs !w-auto"
                  value={alertCategory}
                  onChange={(e) => setAlertCategory(e.target.value)}
                >
                  <option value="">Tất cả</option>
                  <option value="SECURITY">Bảo mật (SECURITY)</option>
                  <option value="OPERATIONAL">Vận hành (OPERATIONAL)</option>
                </select>
              </label>

              <label className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-zinc-400">
                <span>Mức độ:</span>
                <select
                  className="input !py-1 !px-2 !text-xs !w-auto"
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
                {
                  header: 'Thời gian',
                  cell: (a) => (
                    <span className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                      {formatLocal(a.createdAt)}
                    </span>
                  ),
                },
                {
                  header: 'Tiêu đề',
                  cell: (a) => (
                    <span className="font-medium text-slate-900 dark:text-zinc-100">
                      {a.summary}
                    </span>
                  ),
                },
                {
                  header: 'Danh mục',
                  cell: (a) => (
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                        a.category === 'SECURITY'
                          ? 'bg-purple-500/10 text-purple-700 ring-purple-500/20 dark:bg-purple-500/15 dark:text-purple-300'
                          : 'bg-blue-500/10 text-blue-700 ring-blue-500/20 dark:bg-blue-500/15 dark:text-blue-300'
                      }`}
                    >
                      {a.category}
                    </span>
                  ),
                },
                {
                  header: 'Mức độ',
                  cell: (a) => (
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold ring-1 ring-inset ${
                        SEVERITY_TONES[a.severity] ?? 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {a.severity}
                    </span>
                  ),
                },
                {
                  header: 'Trạng thái',
                  cell: (a) => <StatusBadge status={a.status} />,
                },
                {
                  header: 'Thao tác',
                  cell: (a) => (
                    <button
                      type="button"
                      className="btn-secondary !py-1 !px-2.5 !text-xs font-medium"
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
          <div className="rounded-xl border border-slate-200/80 bg-white p-3.5 shadow-xs dark:border-white/[0.07] dark:bg-[var(--surface)]">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Loại sự kiện
              <input
                className="input mt-1 max-w-xs font-mono text-xs uppercase"
                placeholder="Ví dụ: AUTH_LOGIN_FAILED"
                value={eventType}
                onChange={(e) => {
                  setType(e.target.value.toUpperCase());
                  setCursor('');
                  setPrevious([]);
                }}
              />
            </label>
          </div>

          {eventsQuery.isPending ? (
            <LoadingState />
          ) : eventsQuery.isError ? (
            <ErrorState error={eventsQuery.error} onRetry={() => void eventsQuery.refetch()} />
          ) : !eventsQuery.data.items.length ? (
            <EmptyState message="Chưa có sự kiện khớp bộ lọc" />
          ) : (
            <div className="space-y-3.5">
              <DataTable
                caption="Sự kiện hệ thống"
                rows={eventsQuery.data.items}
                rowKey={(e) => e.eventId}
                columns={[
                  {
                    header: 'Thời gian',
                    cell: (e) => (
                      <span className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                        {formatLocal(e.occurredAt)}
                      </span>
                    ),
                  },
                  {
                    header: 'Loại',
                    cell: (e) => (
                      <span className="font-mono text-xs font-semibold text-slate-800 dark:text-zinc-200">
                        {e.eventType}
                      </span>
                    ),
                  },
                  {
                    header: 'Mức độ',
                    cell: (e) => (
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-bold ring-1 ring-inset ${
                          SEVERITY_TONES[e.severity] ?? 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {e.severity}
                      </span>
                    ),
                  },
                  {
                    header: 'Nguồn',
                    cell: (e) => (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:bg-zinc-800 dark:text-zinc-400">
                        {e.source === 'SIMULATED' ? 'SIMULATED · DEMO' : e.source}
                      </span>
                    ),
                  },
                  {
                    header: 'Metadata',
                    cell: (e) => (
                      <span className="font-mono text-xs text-slate-400 dark:text-zinc-500">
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
                    className="btn-secondary !py-1 !px-2.5 !text-xs font-medium"
                    onClick={() => {
                      const prev = [...previous];
                      const last = prev.pop() ?? '';
                      setPrevious(prev);
                      setCursor(last);
                    }}
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Trang trước</span>
                  </button>
                )}
                {eventsQuery.data.nextCursor && (
                  <button
                    type="button"
                    className="btn-secondary !py-1 !px-2.5 !text-xs font-medium"
                    onClick={() => {
                      setPrevious([...previous, cursor]);
                      setCursor(eventsQuery.data.nextCursor ?? '');
                    }}
                  >
                    <span>Tải thêm</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
