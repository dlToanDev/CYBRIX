import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type ChangeEvent, useEffect, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import type { CameraRegion, SeatState } from '../../api/types';
import { buildVisionConfig } from './vision-config';
import { Dialog } from '../../components/Dialog';

type Point = [number, number];
export function RoiEditor({
  cameraId,
  cameraCode,
  seats,
  regions,
  onClose,
}: {
  cameraId: string;
  cameraCode: string;
  seats: SeatState[];
  regions: CameraRegion[];
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const [seatId, setSeatId] = useState(seats[0]?.seatId ?? '');
  const [points, setPoints] = useState<Point[]>(
    () => regions.find((r) => r.seatId === seats[0]?.seatId)?.polygon ?? [],
  );
  const [x, setX] = useState('0');
  const [y, setY] = useState('0');
  const [image, setImage] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [savedRegions, setSavedRegions] = useState<Record<string, CameraRegion>>({});
  const mergedRegions = new Map(regions.map((r) => [r.seatId, r]));
  Object.values(savedRegions).forEach((r) => mergedRegions.set(r.seatId, r));
  const dirty = JSON.stringify(points) !== JSON.stringify(mergedRegions.get(seatId)?.polygon ?? []);
  function exportConfig() {
    const config = buildVisionConfig(cameraCode, seats, [...mergedRegions.values()]);
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(config, null, 2) + '\n'], { type: 'application/json' }),
    );
    const a = document.createElement('a');
    a.href = url;
    a.download = `${cameraCode}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image);
    },
    [image],
  );
  const save = useMutation({
    mutationFn: () =>
      apiFetch<CameraRegion>('/camera-seat-regions', {
        method: 'PUT',
        json: { cameraId, seatId, polygon: points },
      }),
    onSuccess: (region) => {
      setSavedRegions((old) => ({ ...old, [region.seatId]: region }));
      setMessage('Đã lưu vùng ghế');
      void qc.invalidateQueries({ queryKey: ['camera-regions', cameraId] });
    },
    onError: (e) => setMessage(e instanceof ApiError ? e.message : 'Lưu vùng ghế thất bại'),
  });
  function addPoint(point: Point) {
    if (points.length < 20) {
      setPoints([...points, point]);
      setMessage('');
    }
  }
  function loadImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) setImage(URL.createObjectURL(file));
  }
  const numericX = Number(x),
    numericY = Number(y);
  const validPoint =
    x.trim() !== '' &&
    y.trim() !== '' &&
    Number.isFinite(numericX) &&
    Number.isFinite(numericY) &&
    numericX >= 0 &&
    numericX <= 1 &&
    numericY >= 0 &&
    numericY <= 1;
  return (
    <Dialog title="Vùng quan sát ghế" onClose={onClose}>
      <div className="space-y-3 text-sm">
        <p>
          Chọn ảnh mẫu từ video rồi bấm lần lượt các đỉnh quanh ghế (3–20 điểm). Ảnh chỉ được xem trên máy của
          bạn.
        </p>
        <label className="label" htmlFor="roi-seat">
          Ghế
        </label>
        <select
          className="input"
          id="roi-seat"
          value={seatId}
          onChange={(e) => {
            const id = e.target.value;
            setSeatId(id);
            setPoints(mergedRegions.get(id)?.polygon ?? []);
            setMessage('');
          }}
        >
          {seats.map((s) => (
            <option key={s.seatId} value={s.seatId}>
              {s.seatCode}
            </option>
          ))}
        </select>
        <label className="label" htmlFor="roi-image">
          Ảnh mẫu
        </label>
        <input id="roi-image" type="file" accept="image/*" onChange={loadImage} />
        <svg
          role="img"
          aria-label="Bản vẽ vùng ghế"
          viewBox="0 0 1000 600"
          className="w-full cursor-crosshair rounded-lg border border-slate-200 bg-slate-50 dark:border-white/[0.08] dark:bg-black/30"
          onClick={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            if (r.width && r.height)
              addPoint([
                Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)),
                Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)),
              ]);
          }}
        >
          {image && <image href={image} width="1000" height="600" preserveAspectRatio="none" />}
          <polygon
            points={points.map(([px, py]) => `${px * 1000},${py * 600}`).join(' ')}
            fill="rgba(37,99,235,0.2)"
            stroke="#2563eb"
            strokeWidth="3"
          />
          {points.map(([px, py], i) => (
            <circle key={i} cx={px * 1000} cy={py * 600} r="6" fill="#1d4ed8" />
          ))}
        </svg>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex-1 text-xs text-slate-600 dark:text-zinc-400">
            X (0–1)
            <input
              aria-label="Tọa độ X"
              className="input !py-1 !text-xs font-mono"
              type="number"
              min="0"
              max="1"
              step="0.01"
              value={x}
              onChange={(e) => setX(e.target.value)}
            />
          </label>
          <label className="flex-1 text-xs text-slate-600 dark:text-zinc-400">
            Y (0–1)
            <input
              aria-label="Tọa độ Y"
              className="input !py-1 !text-xs font-mono"
              type="number"
              min="0"
              max="1"
              step="0.01"
              value={y}
              onChange={(e) => setY(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn-secondary !py-1.5 !px-3 !text-xs font-semibold"
            disabled={!validPoint || points.length >= 20}
            onClick={() => addPoint([numericX, numericY])}
          >
            Thêm điểm
          </button>
        </div>
        <p className="font-mono text-xs text-slate-500 dark:text-zinc-400">
          {points.length} điểm · {points.map((p) => `(${p.map((v) => v.toFixed(2)).join(', ')})`).join(' → ')}
        </p>
        {message && <p role={save.isError ? 'alert' : 'status'}>{message}</p>}
        <p className="text-xs text-slate-500 dark:text-zinc-400">
          Sau khi lưu ROI, xuất cấu hình và khởi động lại Python với file vừa tải; dùng --video để chọn nguồn
          cục bộ.
        </p>
        <button
          type="button"
          className="btn-secondary !py-1.5 !px-3 !text-xs font-semibold"
          disabled={!mergedRegions.size || dirty || save.isPending}
          onClick={exportConfig}
        >
          Xuất cấu hình Python
        </button>
        <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-100 dark:border-white/[0.08]">
          <button type="button" className="btn-secondary !text-xs font-semibold" onClick={onClose}>
            Đóng
          </button>
          <button
            type="button"
            className="btn-secondary !text-xs font-semibold"
            disabled={!points.length}
            onClick={() => setPoints(points.slice(0, -1))}
          >
            Bỏ điểm cuối
          </button>
          <button
            type="button"
            className="btn-secondary !text-xs font-semibold"
            onClick={() => {
              setPoints([]);
              setMessage('');
            }}
          >
            Vẽ lại
          </button>
          <button
            type="button"
            className="btn-primary !text-xs font-semibold"
            disabled={points.length < 3 || !seatId || save.isPending}
            onClick={() => save.mutate()}
          >
            Lưu vùng ghế
          </button>
        </div>
      </div>
    </Dialog>
  );
}
