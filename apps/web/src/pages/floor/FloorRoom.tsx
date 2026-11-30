import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Gamepad2, Grip, LayoutGrid, Monitor, Save } from 'lucide-react';
import { useRef, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import type { FloorLayout, FloorStation, FloorZone } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { useToast } from '../../components/Toast';
import { moveStation, resizeLayout, roomLayout } from './layout';
import { StationCard } from './StationCard';

export function FloorRoom({
  zone,
  visibleIds,
  onSelect,
}: {
  zone: FloorZone;
  visibleIds: Set<string>;
  onSelect: (station: FloorStation) => void;
}) {
  const { can } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [draft, setDraft] = useState<FloorLayout | null>(null);
  const [version, setVersion] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState('');
  const dragging = useRef<{ id: string; pointerId: number; x: number; y: number; moved: boolean } | null>(
    null,
  );
  const suppressClick = useRef(false);
  const editing = draft !== null;
  const layout = draft ?? roomLayout(zone);
  const displayRows =
    !editing && !zone.floorLayout?.rows
      ? Math.max(1, Math.ceil(zone.stations.length / layout.columns))
      : layout.rows;
  const stations = new Map(zone.stations.map((s) => [s.id, s]));
  const placements = new Map(layout.placements.map((p) => [`${p.row}:${p.column}`, p.stationId]));
  const mut = useMutation({
    mutationFn: () => apiFetch(`/zones/${zone.id}/layout`, { method: 'PUT', json: { ...draft, version } }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['floor-plan'] });
      setDraft(null);
      setSelected(null);
      toast('success', `Đã lưu bố trí ${zone.name}`);
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Không lưu được sơ đồ'),
  });
  function resize(columns: number, rows: number) {
    if (
      !draft ||
      !Number.isInteger(columns) ||
      !Number.isInteger(rows) ||
      columns < 1 ||
      columns > 20 ||
      rows < 1 ||
      rows > 100
    )
      return;
    const next = resizeLayout(draft, columns, rows);
    if (!next) return setError('Kích thước này không đủ chỗ cho tất cả máy');
    setError('');
    setDraft(next);
  }
  function move(id: string, row: number, column: number) {
    if (!draft || mut.isPending) return;
    setDraft(moveStation(draft, id, row, column));
    setSelected(null);
  }
  return (
    <div className="workspace-panel p-4 sm:p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--line)] bg-[var(--surface-muted)]">
            <Gamepad2 className="h-4 w-4 text-slate-500" />
          </span>
          <h2 className="text-sm font-semibold text-slate-800 dark:text-zinc-100">
            {zone.name} ({zone.code})
          </h2>
          <span className="workspace-muted rounded-md border border-[var(--line)] px-2 py-0.5 text-xs font-medium">
            {zone.stations.length} máy
          </span>
        </div>
        {can('zones.manage') && can('stations.manage') && !editing && (
          <button
            type="button"
            className="btn-secondary !text-xs"
            onClick={() => {
              setDraft(roomLayout(zone));
              setVersion(zone.layoutVersion ?? 0);
              setError('');
            }}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Bố trí {zone.code}
          </button>
        )}
      </div>

      {editing && (
        <div className="mb-4 space-y-3 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-4">
          <p className="workspace-muted text-xs leading-relaxed">
            Kéo máy đến ô mong muốn, hoặc chọn máy rồi bấm ô đích. Hai máy sẽ đổi chỗ nếu ô đã có máy. Chừa ô
            trống để tạo lối đi.
          </p>
          <fieldset disabled={mut.isPending} className="flex flex-wrap items-end gap-3">
            <div>
              <label className="label" htmlFor={`cols-${zone.id}`}>
                Số cột
              </label>
              <input
                className="input !w-20"
                id={`cols-${zone.id}`}
                type="number"
                min={1}
                max={20}
                value={layout.columns}
                onChange={(e) => resize(Number(e.target.value), layout.rows)}
              />
            </div>
            <div>
              <label className="label" htmlFor={`rows-${zone.id}`}>
                Số hàng
              </label>
              <input
                className="input !w-20"
                id={`rows-${zone.id}`}
                type="number"
                min={1}
                max={100}
                value={layout.rows}
                onChange={(e) => resize(layout.columns, Number(e.target.value))}
              />
            </div>
            <button
              type="button"
              className="btn-secondary !text-xs"
              onClick={() => {
                setDraft({
                  ...layout,
                  placements: zone.stations.map((s, i) => ({
                    stationId: s.id,
                    row: Math.floor(i / layout.columns),
                    column: i % layout.columns,
                  })),
                });
                setSelected(null);
                setError('');
              }}
            >
              Tự xếp theo hàng
            </button>
            <div className="ml-auto flex gap-2">
              <button
                type="button"
                className="btn-secondary !text-xs"
                onClick={() => {
                  setDraft(null);
                  setSelected(null);
                  setError('');
                }}
              >
                Hủy bố trí
              </button>
              <button
                type="button"
                className="btn-primary !text-xs"
                onClick={() => {
                  setError('');
                  mut.mutate();
                }}
              >
                <Save className="h-3.5 w-3.5" />
                {mut.isPending ? 'Đang lưu…' : 'Lưu bố trí'}
              </button>
            </div>
          </fieldset>
          <p role="status" className="text-xs text-slate-600 dark:text-zinc-300">
            {selected
              ? `Đã chọn ${stations.get(selected)?.code}. Chọn ô đích để di chuyển.`
              : 'Vị trí chỉ được lưu khi bấm Lưu bố trí.'}
          </p>
          {error && (
            <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">
              {error}
            </p>
          )}
        </div>
      )}

      {zone.stations.length === 0 && !editing ? (
        <p className="py-6 text-center text-sm text-slate-500 dark:text-zinc-400">
          Khu chưa có máy. Chọn “Thêm hàng loạt máy” để bắt đầu.
        </p>
      ) : (
        <>
          <div
            className="floor-board overflow-x-auto rounded-lg p-3 sm:p-4"
            aria-label={`Sơ đồ ${zone.name}`}
          >
            <div
              className="grid gap-3"
              style={{
                gridTemplateColumns: `repeat(${layout.columns}, minmax(192px, 1fr))`,
                minWidth: layout.columns * 192 + (layout.columns - 1) * 12,
              }}
            >
              {Array.from({ length: displayRows * layout.columns }, (_, i) => {
                const row = Math.floor(i / layout.columns),
                  column = i % layout.columns;
                const id = placements.get(`${row}:${column}`);
                const station = id ? stations.get(id) : undefined;
                const cellLabel = `Hàng ${row + 1}, cột ${column + 1}`;
                return (
                  <div
                    key={i}
                    data-layout-room={zone.id}
                    data-row={row}
                    data-column={column}
                    style={{ minHeight: editing ? 88 : 224 }}
                    className="relative"
                  >
                    {editing ? (
                      <button
                        type="button"
                        disabled={mut.isPending}
                        style={{ userSelect: 'none', touchAction: station ? 'none' : 'auto' }}
                        onPointerDown={(e) => {
                          suppressClick.current = false;
                          if (!station || e.button !== 0 || dragging.current) return;
                          dragging.current = {
                            id: station.id,
                            pointerId: e.pointerId,
                            x: e.clientX,
                            y: e.clientY,
                            moved: false,
                          };
                          e.currentTarget.setPointerCapture?.(e.pointerId);
                        }}
                        onPointerMove={(e) => {
                          const drag = dragging.current;
                          if (!drag || drag.pointerId !== e.pointerId) return;
                          if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 5) {
                            drag.moved = true;
                            setSelected(drag.id);
                          }
                        }}
                        onPointerUp={(e) => {
                          const drag = dragging.current;
                          if (!drag || drag.pointerId !== e.pointerId) return;
                          dragging.current = null;
                          if (!drag.moved) return;
                          suppressClick.current = true;
                          const target = document
                            .elementFromPoint(e.clientX, e.clientY)
                            ?.closest<HTMLElement>('[data-layout-room]');
                          if (target?.dataset.layoutRoom === zone.id)
                            move(drag.id, Number(target.dataset.row), Number(target.dataset.column));
                          else setSelected(null);
                        }}
                        onPointerCancel={() => {
                          dragging.current = null;
                          setSelected(null);
                        }}
                        onClick={() => {
                          if (suppressClick.current) {
                            suppressClick.current = false;
                            return;
                          }
                          if (selected) move(selected, row, column);
                          else if (station) setSelected(station.id);
                        }}
                        aria-pressed={!!station && selected === station.id}
                        aria-label={`${cellLabel}${station ? `: ${station.code}` : ': Ô trống'}`}
                        className={`flex h-full min-h-[88px] w-full flex-col items-center justify-center gap-1 rounded-lg border text-xs transition-colors ${station ? (selected === station.id ? 'border-blue-500 bg-blue-100 text-blue-900 ring-2 ring-blue-400 dark:bg-blue-950 dark:text-blue-100' : 'cursor-grab border-slate-300 bg-white text-slate-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200') : 'border-dashed border-slate-300 text-slate-400 hover:border-blue-400 hover:bg-blue-50 dark:border-zinc-800 dark:hover:bg-blue-950/40'}`}
                      >
                        {station ? (
                          <>
                            <Grip className="h-4 w-4 text-slate-400" />
                            <span className="font-mono font-bold">{station.code}</span>
                          </>
                        ) : (
                          <Monitor className="h-4 w-4 opacity-30" />
                        )}
                        <span className="text-xs opacity-70">
                          {row + 1} : {column + 1}
                        </span>
                      </button>
                    ) : station && visibleIds.has(station.id) ? (
                      <div title={cellLabel} className="h-full">
                        <StationCard station={station} onSelect={onSelect} />
                      </div>
                    ) : (
                      <div
                        title={cellLabel}
                        className="flex h-full min-h-[180px] items-center justify-center rounded-lg text-xs text-slate-400 dark:text-zinc-600"
                      >
                        {station ? 'Đã lọc' : <span className="sr-only">Lối đi / ô trống</span>}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          <p className="mt-2 text-xs text-slate-400 dark:text-zinc-500">
            {displayRows} hàng × {layout.columns} cột · Vị trí cố định theo phòng · Cuộn ngang để xem hết sơ
            đồ
          </p>
        </>
      )}
    </div>
  );
}
