import clsx from 'clsx';
import type { FloorStation } from '../../api/types';
import { formatDuration } from '../../lib/format';
import { isDemoSource, SEAT_LABEL, SEAT_TONE, SESSION_LABEL, SESSION_TONE, sessionState } from './labels';

export function StationCard({ station, onSelect }: { station: FloorStation; onSelect: (s: FloorStation) => void }) {
  const st = sessionState(station);
  const occ = station.seat?.occupancy ?? 'UNKNOWN';
  return (
    <button
      type="button"
      onClick={() => onSelect(station)}
      className="flex w-full flex-col gap-2 rounded-lg border border-slate-200 bg-white p-3 text-left shadow-sm hover:border-blue-400"
    >
      <span className="flex items-center justify-between">
        <span className="font-semibold">{station.code}</span>
        {isDemoSource(station.seat?.source) && <span className="rounded bg-violet-100 px-1 text-[10px] font-bold text-violet-800">DEMO</span>}
      </span>
      <span className={clsx('w-fit rounded px-2 py-0.5 text-xs font-medium', SESSION_TONE[st])}>Phiên: {SESSION_LABEL[st]}</span>
      <span className={clsx('w-fit rounded px-2 py-0.5 text-xs font-medium', SEAT_TONE[occ])}>Ghế: {SEAT_LABEL[occ]}</span>
      {station.seat?.hint === 'SEAT_EMPTY_WITH_SESSION' && <span className="text-xs text-amber-800">Gợi ý kiểm tra: ghế trống nhưng có phiên</span>}
      {station.seat?.hint === 'SEAT_OCCUPIED_NO_SESSION' && <span className="text-xs text-amber-800">Cần kiểm tra: ghế có người nhưng chưa có phiên</span>}
      {station.session && (
        <span className="text-xs text-slate-600">
          {station.session.customerName ?? 'Khách vãng lai'} · {formatDuration(station.session.elapsedSeconds)}
        </span>
      )}
    </button>
  );
}
