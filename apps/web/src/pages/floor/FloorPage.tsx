import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Gamepad2,
  Monitor,
  MessageCircle,
  Play,
  RefreshCw,
  Search,
  StopCircle,
  Wrench,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError, apiFetch } from '../../api/client';
import { useFloorPlan } from '../../api/hooks';
import type { FloorStation, FloorZone, Occupancy } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { Drawer } from '../../components/Drawer';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { useToast } from '../../components/Toast';
import { formatDuration, formatLocal, formatVnd } from '../../lib/format';
import { EndSessionDialog } from './EndSessionDialog';
import { SEAT_LABEL, SESSION_LABEL, sessionState, type SessionState } from './labels';
import { StartSessionDialog } from './StartSessionDialog';
import { FloorRoom } from './FloorRoom';
import { SetupActions } from '../stations/SetupActions';

type Sel = { station: FloorStation; zone: FloorZone };

export function FloorPage() {
  const q = useFloorPlan();
  const [params] = useSearchParams();
  const [zoneId, setZoneId] = useState(params.get('zone') ?? '');
  const [search, setSearch] = useState('');
  const [sessionFilter, setSessionFilter] = useState<'' | SessionState>('');
  const [seatFilter, setSeatFilter] = useState<'' | Occupancy>('');
  const [sel, setSel] = useState<Sel | null>(null);

  const zones = useMemo(() => {
    if (!q.data) return [];
    return q.data.zones
      .filter((z) => !zoneId || z.id === zoneId)
      .map((z) => ({
        ...z,
        stations: z.stations.filter(
          (s) =>
            (!search.trim() ||
              `${s.code} ${s.name} ${s.session?.customerName ?? ''}`
                .toLocaleLowerCase('vi')
                .includes(search.trim().toLocaleLowerCase('vi'))) &&
            (!sessionFilter || sessionState(s) === sessionFilter) &&
            (!seatFilter || (s.seat?.occupancy ?? 'UNKNOWN') === seatFilter),
        ),
      }));
  }, [q.data, zoneId, sessionFilter, seatFilter, search]);

  // Keep drawer synchronized on SSE refresh
  const current = sel && q.data ? (findStation(q.data.zones, sel.station.id) ?? sel) : sel;

  // Stats
  const allStations = useMemo(() => {
    return q.data?.zones.filter((z) => !zoneId || z.id === zoneId).flatMap((z) => z.stations) ?? [];
  }, [q.data, zoneId]);

  const activeCount = allStations.filter((s) => sessionState(s) === 'ACTIVE').length;
  const freeCount = allStations.filter((s) => sessionState(s) === 'FREE').length;
  const maintCount = allStations.filter((s) => sessionState(s) === 'MAINTENANCE').length;
  const shownCount = zones.reduce((sum, z) => sum + z.stations.length, 0);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="workspace-eyebrow mb-2">Vận hành phòng máy</p>
          <h1 className="workspace-heading">Sơ đồ phòng máy</h1>
          <p className="workspace-muted mt-2 text-sm">
            Chọn máy để mở phiên, xem chi tiết hoặc cập nhật bảo trì.
          </p>
        </div>
        <SetupActions zoneId={zoneId || undefined} />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {(
          [
            {
              label: 'Tổng số máy',
              value: allStations.length,
              icon: Monitor,
              filter: '',
              detail: `${zoneId ? 'Trong khu vực đã chọn' : `${q.data?.zones.length ?? 0} khu vực`}`,
              tone: 'text-slate-500',
            },
            {
              label: 'Đang chơi',
              value: activeCount,
              icon: Gamepad2,
              filter: 'ACTIVE',
              detail: 'Phiên đang diễn ra',
              tone: 'text-brand',
            },
            {
              label: 'Sẵn sàng phục vụ',
              value: freeCount,
              icon: CheckCircle2,
              filter: 'FREE',
              detail: 'Chưa có phiên chơi',
              tone: 'text-slate-500',
            },
            {
              label: 'Đang bảo trì',
              value: maintCount,
              icon: Wrench,
              filter: 'MAINTENANCE',
              detail: 'Tạm ngừng phục vụ',
              tone: 'text-amber-600',
            },
          ] as const
        ).map((stat) => {
          const Icon = stat.icon;
          return (
            <button
              key={stat.label}
              type="button"
              className={`workspace-kpi !p-4 hover:border-slate-400 ${sessionFilter === stat.filter && stat.filter ? '!border-brand' : ''}`}
              aria-pressed={sessionFilter === stat.filter}
              onClick={() => setSessionFilter(sessionFilter === stat.filter ? '' : stat.filter)}
            >
              <span className="mb-3 flex w-full items-center justify-between gap-2">
                <span className="workspace-muted text-xs font-medium">{stat.label}</span>
                <Icon className={`h-[17px] w-[17px] ${stat.tone}`} strokeWidth={1.6} />
              </span>
              <span className="workspace-kpi-value !text-[27px]">
                {stat.value.toString().padStart(2, '0')}
              </span>
              <span className="workspace-muted mt-2 text-xs">{stat.detail}</span>
            </button>
          );
        })}
      </div>
      <div className="workspace-panel overflow-hidden">
        <div className="flex flex-wrap items-end gap-3 p-4">
          <div className="min-w-[180px] flex-1">
            <label htmlFor="floor-search" className="label">
              Tìm máy / khách hàng
            </label>
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <input
                id="floor-search"
                className="input !pl-9"
                placeholder="Mã máy, tên khách hàng…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <Filter
            label="Khu"
            value={zoneId}
            onChange={setZoneId}
            options={[
              ['', 'Tất cả khu vực'],
              ...(q.data?.zones.map((z) => [z.id, `${z.name} (${z.code})`] as [string, string]) ?? []),
            ]}
          />
          <Filter
            label="Trạng thái phiên"
            value={sessionFilter}
            onChange={(v) => setSessionFilter(v as '' | SessionState)}
            options={[['', 'Tất cả'], ...(Object.entries(SESSION_LABEL) as [string, string][])]}
          />
          <Filter
            label="Trạng thái ghế"
            value={seatFilter}
            onChange={(v) => setSeatFilter(v as '' | Occupancy)}
            options={[['', 'Tất cả'], ...(Object.entries(SEAT_LABEL) as [string, string][])]}
          />
          <button
            type="button"
            aria-label="Làm mới sơ đồ"
            title="Làm mới sơ đồ"
            className="btn-secondary !px-3"
            onClick={() => void q.refetch()}
            disabled={q.isFetching}
          >
            <RefreshCw className={`h-4 w-4 ${q.isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] bg-[var(--surface-muted)] px-4 py-2.5 text-xs">
          <span className="workspace-muted">
            Hiển thị <strong className="font-semibold text-[var(--ink)]">{shownCount}</strong> /{' '}
            {allStations.length} máy
          </span>
          <div className="flex flex-wrap gap-4">
            <span className="flex items-center gap-1.5">
              <i className="h-1.5 w-1.5 rounded-full bg-brand" />
              Đang chơi
            </span>
            <span className="flex items-center gap-1.5">
              <i className="h-1.5 w-1.5 rounded-full bg-slate-400" />
              Sẵn sàng
            </span>
            <span className="flex items-center gap-1.5">
              <i className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Tạm dừng / bảo trì
            </span>
          </div>
        </div>
      </div>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : zones.length === 0 ||
        ((sessionFilter || seatFilter || search.trim()) && zones.every((z) => z.stations.length === 0)) ? (
        <EmptyState message="Không có máy nào khớp bộ lọc" />
      ) : (
        <div className="space-y-5">
          {zones.map((z) => (
            <FloorRoom
              key={z.id}
              zone={q.data!.zones.find((original) => original.id === z.id)!}
              visibleIds={new Set(z.stations.map((s) => s.id))}
              onSelect={(station) => setSel({ station, zone: z })}
            />
          ))}
        </div>
      )}

      {current && <StationDrawer sel={current} onClose={() => setSel(null)} />}
    </section>
  );
}

function findStation(zones: FloorZone[], id: string): Sel | null {
  for (const zone of zones) {
    const station = zone.stations.find((s) => s.id === id);
    if (station) return { station, zone };
  }
  return null;
}

function Filter({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  const id = `f-${label}`;
  return (
    <div className="min-w-[150px] flex-1 sm:flex-none">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

function StationDrawer({ sel, onClose }: { sel: Sel; onClose: () => void }) {
  const { station: s, zone } = sel;
  const { can } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [dialog, setDialog] = useState<'start' | 'maintenance' | null>(null);
  const [ending, setEnding] = useState<{ id: string; hasCustomer: boolean } | null>(null);
  const st = sessionState(s);
  const toMaintenance = s.maintenanceStatus === 'NORMAL';

  const maint = useMutation({
    mutationFn: () =>
      apiFetch(`/stations/${s.id}/maintenance`, {
        method: 'POST',
        json: { status: toMaintenance ? 'MAINTENANCE' : 'NORMAL' },
      }),
    onSuccess: () => {
      toast('success', toMaintenance ? `Đã chuyển ${s.code} sang bảo trì` : `${s.code} đã hoạt động lại`);
      void qc.invalidateQueries({ queryKey: ['floor-plan'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (e) => toast('error', e instanceof ApiError ? e.message : 'Thao tác thất bại'),
    onSettled: () => setDialog(null),
  });

  return (
    <Drawer title={`${s.code} — ${s.name}`} onClose={onClose}>
      <div className="space-y-4">
        {/* Machine Info */}
        <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5 text-xs dark:border-white/[0.07] dark:bg-zinc-900/50">
          <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            Thông tin chi tiết
          </div>
          <dl className="space-y-2 text-slate-700 dark:text-zinc-300">
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-zinc-400">Trạng thái phiên:</span>
              <span className="font-semibold text-slate-900 dark:text-zinc-100">
                Phiên: {SESSION_LABEL[st]}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500 dark:text-zinc-400">Ghế cảm biến:</span>
              <span className="font-semibold text-slate-900 dark:text-zinc-100">
                {s.seat ? `Ghế: ${s.seat.code} · ${SEAT_LABEL[s.seat.occupancy]}` : 'Chưa gán ghế'}
              </span>
            </div>

            {s.seat?.hint && (
              <div className="flex items-center gap-1.5 rounded-md border border-amber-200 bg-amber-50 p-2 text-xs font-medium text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/30 dark:text-amber-300">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  {s.seat.hint === 'SEAT_EMPTY_WITH_SESSION'
                    ? 'Gợi ý kiểm tra: ghế trống nhưng có phiên'
                    : 'Cần kiểm tra: ghế có người nhưng chưa có phiên'}
                </span>
              </div>
            )}

            {s.seat?.lastObservedAt && (
              <div className="flex items-center justify-between text-xs text-slate-400 dark:text-zinc-500">
                <span>Quan sát lúc:</span>
                <span className="font-mono">{formatLocal(s.seat.lastObservedAt)}</span>
              </div>
            )}
          </dl>
        </div>

        {/* Active Session Card */}
        {s.session && (
          <div className="rounded-lg border border-blue-200/70 bg-blue-50/40 p-3.5 text-xs dark:border-blue-900/40 dark:bg-blue-950/20">
            <div className="mb-2 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">
              <Clock className="h-3 w-3" />
              <span>Phiên chơi hiện tại</span>
            </div>
            <dl className="space-y-1.5 text-slate-700 dark:text-zinc-300">
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Khách hàng:</span>
                <span className="font-semibold text-slate-900 dark:text-zinc-100">
                  {s.session.customerName ?? 'Khách vãng lai'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Bắt đầu:</span>
                <span className="font-mono">{formatLocal(s.session.startedAt)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Đã chơi:</span>
                <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                  {formatDuration(s.session.elapsedSeconds)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Đơn giá:</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                  {formatVnd(s.session.priceSnapshotVnd)}/giờ
                </span>
              </div>
            </dl>
          </div>
        )}

        {/* Actions Button Group */}
        <div className="flex flex-col gap-2 pt-1">
          {s.session?.customerId && can('chat.manage') && <Link to={`/chat?session=${s.session.id}`} className="btn-secondary w-full justify-center !py-2"><MessageCircle className="h-3.5 w-3.5" />Nhắn tin với máy khách</Link>}
          {!s.session && s.maintenanceStatus === 'NORMAL' && can('sessions.operate') && (
            <button
              type="button"
              className="btn-primary w-full justify-center !py-2"
              onClick={() => setDialog('start')}
            >
              <Play className="h-3.5 w-3.5" />
              <span>Mở phiên</span>
            </button>
          )}

          {s.session && can('sessions.operate') && (
            <button
              type="button"
              className="btn-danger w-full justify-center !py-2"
              onClick={() => setEnding({ id: s.session!.id, hasCustomer: !!s.session!.customerId })}
            >
              <StopCircle className="h-3.5 w-3.5" />
              <span>Kết thúc phiên</span>
            </button>
          )}

          {!s.session && can('stations.maintenance') && (
            <button
              type="button"
              className="btn-secondary w-full justify-center !py-2"
              onClick={() => setDialog('maintenance')}
            >
              <Wrench className="h-3.5 w-3.5" />
              <span>{toMaintenance ? 'Bật bảo trì' : 'Tắt bảo trì'}</span>
            </button>
          )}
        </div>
      </div>

      {dialog === 'start' && (
        <StartSessionDialog
          stationId={s.id}
          stationCode={s.code}
          zoneId={zone.id}
          onClose={() => setDialog(null)}
        />
      )}

      {ending && (
        <EndSessionDialog
          sessionId={ending.id}
          stationCode={s.code}
          hasCustomer={ending.hasCustomer}
          onClose={() => setEnding(null)}
        />
      )}

      {dialog === 'maintenance' && (
        <ConfirmDialog
          title={toMaintenance ? 'Bật bảo trì' : 'Tắt bảo trì'}
          message={
            toMaintenance
              ? `Chuyển ${s.code} sang bảo trì? Máy sẽ không mở phiên được.`
              : `Đưa ${s.code} hoạt động lại?`
          }
          busy={maint.isPending}
          onCancel={() => setDialog(null)}
          onConfirm={() => maint.mutate()}
        />
      )}
    </Drawer>
  );
}
