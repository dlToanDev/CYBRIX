import { useQuery } from '@tanstack/react-query';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Footprints,
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { apiFetch } from '../../api/client';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { useAuth } from '../../auth/AuthProvider';
import { createRoomScene, type RoomScene } from './room-scene';
import type { ClientRoom, RoomZone } from './room-world';

export function StationRoom({ onSelect }: { onSelect: (code: string) => void }) {
  const { user } = useAuth();
  const member = user?.role === 'CUSTOMER';
  const [zoneCode, setZoneCode] = useState('');
  const room = useQuery({
    queryKey: ['client-room', member ? user.id : 'public'],
    queryFn: () => apiFetch<ClientRoom>(member ? '/client/room/current' : '/client/room'),
    refetchInterval: 5000,
    staleTime: 0,
  });
  const zones = room.data?.zones ?? [];
  const zone = zones.find((z) => z.code === zoneCode) ?? zones.find((z) => z.stations.length > 0) ?? zones[0];

  return (
    <section aria-label="Chọn máy trong phòng 3D" className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-sky-300">
            CYBRIX · KHÔNG GIAN CỦA BẠN
          </p>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Phòng máy 3D</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
            Bấm vào mã máy trống để đi tới, hoặc tự di chuyển trong phòng. Đến máy rồi mới đăng nhập tài
            khoản.
          </p>
        </div>
        <span className="flex items-center gap-2 rounded-full border border-sky-400/20 bg-sky-400/10 px-4 py-2 text-sm text-sky-200">
          <Footprints className="h-4 w-4" />
          Chọn chỗ · Đăng nhập · Bắt đầu
        </span>
      </div>
      {room.isPending ? (
        <LoadingState />
      ) : room.isError ? (
        <ErrorState error={room.error} onRetry={() => void room.refetch()} />
      ) : !zone ? (
        <EmptyState message="Phòng chưa có máy. Nhờ quầy thêm máy trước khi bắt đầu." />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <nav aria-label="Chọn khu phòng máy" className="flex flex-wrap gap-2">
              {zones.map((z) => (
                <button
                  key={z.code}
                  type="button"
                  aria-pressed={z.code === zone.code}
                  className={z.code === zone.code ? 'btn-primary' : 'btn-secondary'}
                  onClick={() => setZoneCode(z.code)}
                >
                  {z.name}
                  <span className="rounded-md bg-white/10 px-1.5 py-0.5 text-xs tabular-nums">
                    {z.stations.filter((s) => s.available).length}/{z.stations.length}
                  </span>
                </button>
              ))}
            </nav>
            <div
              className="flex flex-wrap gap-4 text-xs text-slate-300"
              aria-label="Chú thích trạng thái máy"
            >
              <span className="flex items-center gap-2">
                <i className="h-2 w-2 rounded-sm bg-teal-400" />
                Máy trống
              </span>
              <span className="flex items-center gap-2">
                <i className="h-2 w-2 rounded-sm bg-indigo-400" />
                Đang chơi
              </span>
              <span className="flex items-center gap-2">
                <i className="h-2 w-2 rounded-sm bg-amber-400" />
                Bảo trì
              </span>
            </div>
          </div>
          {!zone.stations.length ? (
            <EmptyState message="Khu này chưa có máy. Chọn khu khác hoặc nhờ quầy hỗ trợ." />
          ) : (
            <RoomViewport key={zone.code} zone={zone} onSelect={onSelect} />
          )}
        </>
      )}
    </section>
  );
}

function RoomViewport({ zone, onSelect }: { zone: RoomZone; onSelect: (code: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const labels = useRef(new Map<string, HTMLButtonElement>());
  const scene = useRef<RoomScene>(null);
  const select = useRef(onSelect);
  select.current = onSelect;
  const [message, setMessage] = useState('Bạn đang ở lối vào. Chọn một máy trống để đi tới.');
  const [moving, setMoving] = useState(false);
  const [supported, setSupported] = useState(true);
  const [search, setSearch] = useState('');
  const geometry = `${zone.columns}:${zone.rows}:${zone.stations.map((s) => `${s.code}:${s.row}:${s.column}`).join('|')}`;

  useEffect(() => {
    if (!canvas.current) return;
    const controller = createRoomScene(canvas.current, zone, {
      onArrive: (code) => select.current(code),
      onStatus: (text, walking) => {
        setMessage(text);
        setMoving(walking);
      },
      placeLabel: (code, x, y, visible) => {
        const button = labels.current.get(code);
        if (!button) return;
        button.style.left = `${x}px`;
        button.style.top = `${y}px`;
        button.style.visibility = visible ? 'visible' : 'hidden';
      },
    });
    scene.current = controller;
    setSupported(!!controller);
    setMoving(false);
    setMessage('Bạn đang ở lối vào. Chọn một máy trống để đi tới.');
    return () => {
      controller?.destroy();
      scene.current = null;
    };
    // Availability changes update the same scene; only a changed room geometry resets navigation.
  }, [geometry]);
  useEffect(() => {
    scene.current?.update(zone);
  }, [zone]);

  function choose(code: string) {
    if (scene.current) scene.current.select(code);
    else if (!supported) onSelect(code);
  }
  const controls = [
    { key: 'forward', label: 'Đi tới', Icon: ArrowUp, grid: 'col-start-2' },
    { key: 'left', label: 'Đi sang trái', Icon: ArrowLeft, grid: 'col-start-1 row-start-2' },
    { key: 'back', label: 'Đi lùi', Icon: ArrowDown, grid: 'col-start-2 row-start-2' },
    { key: 'right', label: 'Đi sang phải', Icon: ArrowRight, grid: 'col-start-3 row-start-2' },
  ] as const;

  return (
    <>
      <div
        ref={container}
        className="relative isolate overflow-hidden rounded-2xl border border-sky-400/20 bg-[#0a1427] shadow-2xl shadow-sky-950/30"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0b172b] px-4 py-3">
          <div className="text-sm font-semibold text-slate-200">
            {zone.name}
            <span className="ml-3 font-normal text-slate-400">
              {zone.stations.filter((s) => s.available).length} máy sẵn sàng
            </span>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
              aria-label="Phóng to phòng"
              onClick={() => scene.current?.zoom(0.85)}
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
              aria-label="Thu nhỏ phòng"
              onClick={() => scene.current?.zoom(1.15)}
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10"
              aria-label="Đặt lại góc nhìn"
              onClick={() => scene.current?.reset()}
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              className="hidden h-10 w-10 items-center justify-center rounded-lg text-slate-300 hover:bg-white/10 sm:flex"
              aria-label="Xem phòng toàn màn hình"
              onClick={() => {
                const request = container.current?.requestFullscreen?.();
                request?.catch(() => setMessage('Bạn có thể phóng to phòng bằng nút +.'));
              }}
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="relative h-[min(66dvh,680px)] min-h-[440px]">
          <canvas
            ref={canvas}
            tabIndex={0}
            aria-label="Phòng máy 3D. Dùng W A S D hoặc phím mũi tên để đi, kéo để xoay, nhấn E khi đến gần máy trống."
            aria-describedby="room-controls-help"
            className="h-full w-full touch-none outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-400"
          />
          {supported && (
            <div
              className="pointer-events-none absolute inset-0 overflow-hidden"
              aria-label="Máy trong phòng"
            >
              {zone.stations.map((s) => (
                <button
                  key={s.code}
                  ref={(node) => {
                    if (node) labels.current.set(s.code, node);
                    else labels.current.delete(s.code);
                  }}
                  type="button"
                  data-room-station={s.code}
                  disabled={!s.available}
                  aria-label={`Đi đến máy ${s.code}`}
                  title={`${s.code} · ${s.maintenance ? 'Bảo trì' : s.available ? 'Trống · Bấm để đi tới' : 'Đang chơi'}`}
                  onClick={() => choose(s.code)}
                  style={{ visibility: 'hidden', transform: 'translate(-50%, -100%)' }}
                  className={`pointer-events-auto absolute flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 py-1.5 font-mono text-xs font-bold shadow-lg backdrop-blur-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-white ${s.maintenance ? 'border-amber-500/40 bg-[#352b19]/95 text-amber-200' : s.available ? 'border-teal-300/50 bg-[#0a313d]/95 text-teal-100 hover:border-white hover:bg-teal-800' : 'border-indigo-400/35 bg-[#252b50]/95 text-indigo-200'} disabled:cursor-not-allowed`}
                >
                  <span aria-hidden="true">{s.maintenance ? '⚒' : s.available ? '○' : '●'}</span>
                  {s.code}
                  <span className="sr-only">
                    {s.maintenance ? 'Bảo trì' : s.available ? 'Trống' : 'Đang chơi'}
                  </span>
                </button>
              ))}
            </div>
          )}
          {supported && (
            <div
              className="absolute bottom-4 right-4 grid grid-cols-3 gap-1 rounded-xl border border-white/10 bg-slate-950/70 p-2 backdrop-blur"
              aria-label="Điều khiển di chuyển"
            >
              {controls.map(({ key, label, Icon, grid }) => (
                <button
                  key={key}
                  type="button"
                  aria-label={label}
                  title={label}
                  className={`${grid} flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-200 hover:bg-sky-400/20 active:bg-sky-400/30`}
                  onClick={() => scene.current?.move(key)}
                >
                  <Icon className="h-5 w-5" />
                </button>
              ))}
            </div>
          )}
          {!supported && (
            <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-sm text-slate-300">
              Trình duyệt chưa hiển thị được phòng 3D. Bạn có thể chọn máy trong danh sách bên dưới.
            </div>
          )}
        </div>
        <div className="flex min-h-14 items-center justify-between gap-3 border-t border-white/10 bg-[#0b172b] px-4 py-3">
          <p role="status" className="flex items-center gap-2 text-sm text-sky-100">
            <Footprints
              className={`h-4 w-4 shrink-0 text-teal-300 ${moving ? 'motion-safe:animate-pulse' : ''}`}
            />
            {message}
          </p>
          {moving && (
            <button
              type="button"
              className="flex min-h-10 shrink-0 items-center gap-1 rounded-lg px-3 text-xs text-slate-300 hover:bg-white/10"
              onClick={() => scene.current?.stop()}
            >
              <X className="h-4 w-4" />
              Dừng
            </button>
          )}
        </div>
      </div>
      <p id="room-controls-help" className="text-xs leading-6 text-slate-400">
        W A S D / phím mũi tên: di chuyển · E: chọn máy gần bạn · Kéo chuột hoặc vuốt: xoay phòng · Cuộn / +
        −: thu phóng. Chọn máy chưa bắt đầu tính giờ.
      </p>
      <p className="text-xs leading-6 text-slate-400 sm:hidden">
        Trên điện thoại, mã máy hiện ở dãy gần nhân vật. Di chuyển bằng nút mũi tên, hoặc dùng Tìm nhanh để đi
        đến máy bất kỳ.
      </p>
      <details open={!supported} className="rounded-xl border border-white/10 bg-[#0b172b] px-4 py-3">
        <summary className="cursor-pointer text-sm font-medium text-sky-200">
          Tìm nhanh máy trong phòng
        </summary>
        <div className="relative mt-4">
          <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
          <input
            aria-label="Tìm máy trong phòng 3D"
            placeholder="Nhập mã máy…"
            className="input !pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="mt-3 flex max-h-56 flex-wrap gap-2 overflow-y-auto">
          {zone.stations
            .filter((s) => s.code.toLowerCase().includes(search.toLowerCase()))
            .map((s) => (
              <button
                key={s.code}
                type="button"
                disabled={!s.available}
                className="btn-secondary !text-sm disabled:opacity-40"
                onClick={() => choose(s.code)}
                aria-label={`Tìm và đi đến ${s.code}`}
              >
                {s.code}
                <span className="text-xs font-normal">
                  {s.maintenance ? 'Bảo trì' : s.available ? 'Trống' : 'Đang chơi'}
                </span>
              </button>
            ))}
        </div>
      </details>
    </>
  );
}
