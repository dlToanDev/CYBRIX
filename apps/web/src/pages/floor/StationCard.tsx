import {
  AlertTriangle,
  Armchair,
  BellRing,
  Clock3,
  Gamepad2,
  MessageCircle,
  Pause,
  Power,
  User,
  Wrench,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import type { FloorStation } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { formatDuration } from '../../lib/format';
import { isDemoSource, SEAT_LABEL, SESSION_LABEL, sessionState } from './labels';

export function StationCard({
  station,
  onSelect,
}: {
  station: FloorStation;
  onSelect: (s: FloorStation) => void;
}) {
  const { can } = useAuth();
  const state = sessionState(station);
  const unread = can('chat.manage') && station.session ? (station.notifications?.unreadMessages ?? 0) : 0;
  const pending = can('orders.manage') ? (station.notifications?.pendingOrders ?? 0) : 0;
  const occupancy = station.seat?.occupancy ?? 'UNKNOWN';
  const Icon =
    state === 'ACTIVE' ? Gamepad2 : state === 'PAUSED' ? Pause : state === 'MAINTENANCE' ? Wrench : Power;
  const hint = station.seat?.hint;
  return (
    <div className="station-tile group !p-0" data-state={state}>
      <button
        type="button"
        onClick={() => onSelect(station)}
        className="flex w-full flex-1 flex-col rounded-xl p-4 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand"
      >
        <span className="flex items-center justify-between gap-1">
          <span className="font-mono text-sm font-bold tracking-tight">{station.code}</span>
          {isDemoSource(station.seat?.source) ? (
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-500 dark:bg-white/5 dark:text-slate-400">
              DEMO
            </span>
          ) : (
            <span
              className={`h-1.5 w-1.5 rounded-full ${state === 'ACTIVE' ? 'bg-brand' : state === 'PAUSED' ? 'bg-amber-500' : state === 'MAINTENANCE' ? 'bg-slate-400' : 'bg-slate-300'}`}
            />
          )}
        </span>
        <span className="my-4 flex w-full flex-col items-center gap-3">
          <span className="station-monitor" aria-hidden="true">
            <Icon className="h-[21px] w-[21px]" strokeWidth={1.5} />
          </span>
          <span
            className={`mt-1 text-xs font-medium ${state === 'ACTIVE' ? 'text-brand' : state === 'PAUSED' ? 'text-amber-700 dark:text-amber-300' : 'workspace-muted'}`}
          >
            Phiên: {SESSION_LABEL[state]}
          </span>
        </span>
        {station.session && (
          <span className="mb-3 flex w-full flex-col items-start gap-2 text-xs">
            <span className="workspace-muted flex w-full min-w-0 items-center gap-1.5">
              <User className="h-3 w-3 shrink-0" />
              <span className="truncate">{station.session.customerName ?? 'Khách vãng lai'}</span>
            </span>
            <span className="flex items-center gap-1.5 font-mono font-medium tabular-nums">
              <Clock3 className="h-3.5 w-3.5 shrink-0" />
              {formatDuration(station.session.elapsedSeconds)}
            </span>
          </span>
        )}
        <span className="mt-auto flex w-full items-center gap-1.5 border-t border-[var(--line)] pt-2.5 text-xs text-slate-500 dark:text-slate-400">
          <Armchair className="h-3 w-3 shrink-0" />
          <span>Ghế: {SEAT_LABEL[occupancy]}</span>
          {occupancy === 'OCCUPIED' && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-violet-400" />}
        </span>
        {hint && (
          <span className="mt-2 flex items-start gap-1 rounded bg-amber-50 p-1.5 text-xs leading-relaxed text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
            <span>
              {hint === 'SEAT_EMPTY_WITH_SESSION'
                ? 'Gợi ý kiểm tra: ghế trống nhưng có phiên'
                : 'Cần kiểm tra: ghế có người nhưng chưa có phiên'}
            </span>
          </span>
        )}
      </button>
      {(unread > 0 || pending > 0) && (
        <div
          className="mx-4 mb-3 flex flex-wrap gap-2 border-t border-[var(--line)] pt-2.5"
          aria-label={`Thông báo ${station.code}`}
        >
          {unread > 0 && (
            <Link
              to={`/chat?session=${encodeURIComponent(station.session!.id)}`}
              aria-label={`${station.code}: ${unread} tin nhắn chưa đọc`}
              title={`${unread} tin nhắn chưa đọc · Bấm để trả lời`}
              className="flex min-h-8 items-center gap-1.5 rounded-lg border border-blue-300 bg-blue-50 px-2 text-xs font-semibold text-blue-800 hover:bg-blue-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand dark:border-blue-700 dark:bg-blue-500/15 dark:text-blue-200 dark:hover:bg-blue-500/25"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span className="flex min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 py-0.5 text-xs font-bold tabular-nums text-white">
                {unread > 99 ? '99+' : unread}
              </span>
            </Link>
          )}
          {pending > 0 && (
            <Link
              to={`/orders?${new URLSearchParams({ stationId: station.id, station: station.code, status: 'PENDING' })}`}
              aria-label={`${station.code}: ${pending} đơn gọi món chờ nhận`}
              title={`${pending} đơn gọi món chờ nhận · Bấm để xử lý`}
              className="flex min-h-8 items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-500 dark:border-amber-700 dark:bg-amber-500/15 dark:text-amber-200 dark:hover:bg-amber-500/25"
            >
              <BellRing className="h-4 w-4" aria-hidden="true" />
              <span className="flex min-w-5 items-center justify-center rounded-full bg-amber-500 px-1.5 py-0.5 text-xs font-bold tabular-nums text-slate-950">
                {pending > 99 ? '99+' : pending}
              </span>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
