import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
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
import { StationCard } from './StationCard';

type Sel = { station: FloorStation; zone: FloorZone };

export function FloorPage() {
  const q = useFloorPlan();
  const [zoneId, setZoneId] = useState('');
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
          (s) => (!sessionFilter || sessionState(s) === sessionFilter) && (!seatFilter || (s.seat?.occupancy ?? 'UNKNOWN') === seatFilter),
        ),
      }));
  }, [q.data, zoneId, sessionFilter, seatFilter]);

  // Giữ drawer đồng bộ khi dữ liệu làm mới (SSE)
  const current = sel && q.data ? findStation(q.data.zones, sel.station.id) ?? sel : sel;

  return (
    <section>
      <h1 className="mb-4 text-xl font-semibold">Sơ đồ phòng máy</h1>
      <div className="mb-4 flex flex-wrap gap-3 text-sm">
        <Filter label="Khu" value={zoneId} onChange={setZoneId} options={[['', 'Tất cả'], ...(q.data?.zones.map((z) => [z.id, z.name] as [string, string]) ?? [])]} />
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
      </div>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : zones.every((z) => z.stations.length === 0) ? (
        <EmptyState message="Không có máy nào khớp bộ lọc" />
      ) : (
        zones
          .filter((z) => z.stations.length > 0)
          .map((z) => (
            <div key={z.id} className="mb-6">
              <h2 className="mb-2 font-medium text-slate-700">
                {z.name} ({z.code})
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
                {z.stations.map((s) => (
                  <StationCard key={s.id} station={s} onSelect={(station) => setSel({ station, zone: z })} />
                ))}
              </div>
            </div>
          ))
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

function Filter({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][] }) {
  const id = `f-${label}`;
  return (
    <div>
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
  // Chụp phiên lúc mở dialog kết thúc: sau khi kết thúc, floor-plan làm mới (session = null) nhưng dialog kết quả vẫn phải hiện
  const [ending, setEnding] = useState<{ id: string; hasCustomer: boolean } | null>(null);
  const st = sessionState(s);
  const toMaintenance = s.maintenanceStatus === 'NORMAL';
  const maint = useMutation({
    mutationFn: () => apiFetch(`/stations/${s.id}/maintenance`, { method: 'POST', json: { status: toMaintenance ? 'MAINTENANCE' : 'NORMAL' } }),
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
      <dl className="space-y-2 text-sm">
        <div>Phiên: {SESSION_LABEL[st]}</div>
        <div>Ghế: {s.seat ? `${s.seat.code} · ${SEAT_LABEL[s.seat.occupancy]}` : 'Chưa gán ghế'}</div>
        {s.seat?.hint && <div className="rounded bg-amber-50 p-2 text-amber-900">{s.seat.hint === 'SEAT_EMPTY_WITH_SESSION' ? 'Gợi ý kiểm tra: ghế trống nhưng có phiên' : 'Cần kiểm tra: ghế có người nhưng chưa có phiên'}</div>}
        {s.seat?.lastObservedAt && <div>Quan sát lúc: {formatLocal(s.seat.lastObservedAt)}</div>}
        {s.session && (
          <>
            <div>Khách: {s.session.customerName ?? 'Khách vãng lai'}</div>
            <div>Bắt đầu: {formatLocal(s.session.startedAt)}</div>
            <div>Đã chơi: {formatDuration(s.session.elapsedSeconds)}</div>
            <div>Giá: {formatVnd(s.session.priceSnapshotVnd)}/giờ</div>
          </>
        )}
      </dl>
      <div className="mt-5 flex flex-wrap gap-2">
        {!s.session && s.maintenanceStatus === 'NORMAL' && can('sessions.operate') && (
          <button type="button" className="btn-primary" onClick={() => setDialog('start')}>
            Mở phiên
          </button>
        )}
        {s.session && can('sessions.operate') && (
          <button type="button" className="btn-primary" onClick={() => setEnding({ id: s.session!.id, hasCustomer: !!s.session!.customerId })}>
            Kết thúc phiên
          </button>
        )}
        {!s.session && can('stations.maintenance') && (
          <button type="button" className="btn-secondary" onClick={() => setDialog('maintenance')}>
            {toMaintenance ? 'Bật bảo trì' : 'Tắt bảo trì'}
          </button>
        )}
      </div>
      {dialog === 'start' && <StartSessionDialog stationId={s.id} stationCode={s.code} zoneId={zone.id} onClose={() => setDialog(null)} />}
      {ending && <EndSessionDialog sessionId={ending.id} stationCode={s.code} hasCustomer={ending.hasCustomer} onClose={() => setEnding(null)} />}
      {dialog === 'maintenance' && (
        <ConfirmDialog
          title={toMaintenance ? 'Bật bảo trì' : 'Tắt bảo trì'}
          message={toMaintenance ? `Chuyển ${s.code} sang bảo trì? Máy sẽ không mở phiên được.` : `Đưa ${s.code} hoạt động lại?`}
          busy={maint.isPending}
          onCancel={() => setDialog(null)}
          onConfirm={() => maint.mutate()}
        />
      )}
    </Drawer>
  );
}
