import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Camera as CameraIcon,
  Crop,
  Power,
  Settings,
  Video,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import type { Camera, CameraRegion, SeatState } from '../../api/types';
import { Dialog } from '../../components/Dialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { formatLocal } from '../../lib/format';
import { RoiEditor } from './RoiEditor';

const HEALTH = {
  OK: 'Đang nhận tín hiệu',
  STALE: '⚠ Mất tín hiệu',
  UNKNOWN: 'Chưa có tín hiệu',
};

export function CamerasPage() {
  const qc = useQueryClient();
  const cameras = useQuery({
    queryKey: ['cameras'],
    queryFn: () => apiFetch<Camera[]>('/cameras'),
    refetchInterval: 15_000,
  });
  const [editing, setEditing] = useState<Camera | 'new' | null>(null);
  const [roiCamera, setRoiCamera] = useState<Camera | null>(null);

  const toggle = useMutation({
    mutationFn: (camera: Camera) =>
      apiFetch(`/cameras/${camera.id}`, {
        method: 'PATCH',
        json: { status: camera.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE' },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['cameras'] });
      void qc.invalidateQueries({ queryKey: ['floor-plan'] });
    },
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="workspace-heading">
            Camera và vùng ghế
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Cấu hình AI Vision, nhận diện người ngồi qua ROI và luồng camera RTSP
          </p>
        </div>
        <button
          className="btn-primary !text-xs font-semibold"
          onClick={() => setEditing('new')}
        >
          <CameraIcon className="h-3.5 w-3.5" />
          <span>Thêm camera</span>
        </button>
      </div>

      {toggle.isError && <ErrorState error={toggle.error} />}

      {cameras.isPending ? (
        <LoadingState />
      ) : cameras.isError ? (
        <ErrorState error={cameras.error} onRetry={() => void cameras.refetch()} />
      ) : !cameras.data.length ? (
        <EmptyState message="Chưa có camera. Thêm camera hoặc video để bắt đầu." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {cameras.data.map((c) => (
            <article
              key={c.id}
              className="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm transition-colors hover:border-slate-300 dark:border-white/[0.07] dark:bg-[var(--surface)] dark:hover:border-white/[0.12]"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/[0.06]">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-500/10 text-blue-500">
                      <Video className="h-4 w-4" />
                    </div>
                    <h2 className="text-xs font-semibold text-slate-900 dark:text-white">
                      {c.name} · {c.code}
                    </h2>
                  </div>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
                      c.status === 'DISABLED'
                        ? 'bg-zinc-500/10 text-zinc-400 ring-zinc-500/20'
                        : c.health === 'OK'
                          ? 'bg-emerald-500/10 text-emerald-400 ring-emerald-500/20'
                          : 'bg-amber-500/10 text-amber-400 ring-amber-500/20'
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        c.status === 'DISABLED'
                          ? 'bg-zinc-400'
                          : c.health === 'OK'
                            ? 'bg-emerald-400'
                            : 'bg-amber-400 animate-pulse'
                      }`}
                    />
                    <span>{c.status === 'DISABLED' ? 'Đã tắt' : HEALTH[c.health]}</span>
                  </span>
                </div>

                <div className="space-y-1.5 text-xs text-slate-600 dark:text-zinc-400">
                  <p className="flex items-center gap-2">
                    <span className="text-slate-400 dark:text-zinc-500">Nguồn:</span>
                    <span className="font-mono text-slate-700 dark:text-zinc-300">{c.sourceRefMasked}</span>
                    {c.sourceType === 'SIMULATED' && (
                      <span className="rounded bg-purple-500/10 px-1.5 py-0.5 text-xs font-semibold text-purple-400 ring-1 ring-inset ring-purple-500/20">
                        DEMO
                      </span>
                    )}
                  </p>
                  <p className="flex items-center gap-2">
                    <span className="text-slate-400 dark:text-zinc-500">Quan sát cuối:</span>
                    <span className="font-mono text-slate-700 dark:text-zinc-300">
                      {c.lastSeenAt ? formatLocal(c.lastSeenAt) : 'Chưa có'}
                    </span>
                  </p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-3 dark:border-white/[0.06]">
                <button
                  type="button"
                  className="btn-secondary !py-1 !px-2.5 !text-xs font-semibold"
                  onClick={() => setEditing(c)}
                >
                  <Settings className="h-3.5 w-3.5 text-slate-500 dark:text-zinc-400" />
                  <span>Sửa cấu hình</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary !py-1 !px-2.5 !text-xs font-semibold"
                  onClick={() => setRoiCamera(c)}
                >
                  <Crop className="h-3.5 w-3.5 text-blue-500" />
                  <span>Vùng ghế</span>
                </button>
                <button
                  type="button"
                  className="btn-secondary !py-1 !px-2.5 !text-xs font-semibold"
                  disabled={toggle.isPending}
                  onClick={() => toggle.mutate(c)}
                >
                  <Power className="h-3.5 w-3.5 text-rose-500" />
                  <span>{c.status === 'ACTIVE' ? 'Tắt camera' : 'Bật camera'}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {editing && (
        <CameraDialog
          camera={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {roiCamera && <RegionDialog camera={roiCamera} onClose={() => setRoiCamera(null)} />}
    </section>
  );
}

function RegionDialog({ camera, onClose }: { camera: Camera; onClose: () => void }) {
  const regions = useQuery({
    queryKey: ['camera-regions', camera.id],
    queryFn: () => apiFetch<CameraRegion[]>(`/camera-seat-regions?cameraId=${camera.id}`),
  });
  const seats = useQuery({
    queryKey: ['seat-states'],
    queryFn: () => apiFetch<SeatState[]>('/seat-states'),
  });

  if (regions.isPending || seats.isPending)
    return (
      <Dialog title="Vùng ghế" onClose={onClose}>
        <LoadingState />
      </Dialog>
    );

  if (regions.isError || seats.error)
    return (
      <Dialog title="Vùng ghế" onClose={onClose}>
        <ErrorState
          error={regions.error ?? seats.error}
          onRetry={() => {
            void regions.refetch();
            void seats.refetch();
          }}
        />
      </Dialog>
    );

  return (
    <RoiEditor
      cameraId={camera.id}
      cameraCode={camera.code}
      seats={seats.data}
      regions={regions.data}
      onClose={onClose}
    />
  );
}

function CameraDialog({ camera, onClose }: { camera: Camera | null; onClose: () => void }) {
  const qc = useQueryClient();
  const [code, setCode] = useState(camera?.code ?? '');
  const [name, setName] = useState(camera?.name ?? '');
  const [sourceType, setSourceType] = useState<Camera['sourceType']>(
    camera?.sourceType ?? 'SIMULATED',
  );
  const [sourceRef, setSourceRef] = useState('');
  const [error, setError] = useState('');

  const mutation = useMutation({
    mutationFn: () =>
      apiFetch(camera ? `/cameras/${camera.id}` : '/cameras', {
        method: camera ? 'PATCH' : 'POST',
        json: {
          ...(!camera ? { code } : {}),
          name,
          ...(!camera || camera.sourceType !== sourceType ? { sourceType } : {}),
          ...(sourceRef
            ? { sourceRef }
            : sourceType === 'SIMULATED' && (!camera || camera.sourceType !== sourceType)
              ? { sourceRef: 'SIMULATED' }
              : {}),
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['cameras'] });
      void qc.invalidateQueries({ queryKey: ['floor-plan'] });
      onClose();
    },
    onError: (e) => setError(e instanceof ApiError ? e.message : 'Lưu camera thất bại'),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || (!camera && !/^[a-z0-9-]{2,32}$/.test(code)))
      return setError('Nhập tên và mã camera hợp lệ (2–32 ký tự thường, số hoặc dấu -)');
    if (
      (!camera || camera.sourceType !== sourceType) &&
      sourceType !== 'SIMULATED' &&
      !sourceRef.trim()
    )
      return setError('Cần nhập nguồn camera hoặc video');
    mutation.mutate();
  }

  return (
    <Dialog title={camera ? 'Sửa camera' : 'Thêm camera'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4 text-sm">
        {error && (
          <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </p>
        )}
        <div>
          <label className="label" htmlFor="cam-code">
            Mã camera
          </label>
          <input
            className="input font-mono"
            id="cam-code"
            value={code}
            disabled={!!camera}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="cam-name">
            Tên camera
          </label>
          <input
            className="input"
            id="cam-name"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div>
          <label className="label" htmlFor="cam-type">
            Loại nguồn
          </label>
          <select
            className="input"
            id="cam-type"
            value={sourceType}
            onChange={(e) => setSourceType(e.target.value as Camera['sourceType'])}
          >
            <option value="SIMULATED">Mô phỏng (DEMO)</option>
            <option value="VIDEO_FILE">Video</option>
            <option value="RTSP">Camera RTSP</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="cam-source">
            Nguồn {camera ? '(để trống nếu giữ nguyên)' : ''}
          </label>
          <input
            className="input"
            id="cam-source"
            type={sourceType === 'RTSP' ? 'password' : 'text'}
            autoComplete="off"
            value={sourceRef}
            onChange={(e) => setSourceRef(e.target.value)}
          />
          {camera && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Nguồn hiện tại: {camera.sourceRefMasked}
            </p>
          )}
        </div>
        <div className="flex justify-end pt-3 border-t border-slate-100 dark:border-white/[0.08]">
          <button className="btn-primary !text-xs font-semibold" disabled={mutation.isPending}>
            {mutation.isPending ? 'Đang lưu…' : 'Lưu camera'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
