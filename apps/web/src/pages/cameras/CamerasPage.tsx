import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import type { Camera, CameraRegion, SeatState } from '../../api/types';
import { Dialog } from '../../components/Dialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { formatLocal } from '../../lib/format';
import { RoiEditor } from './RoiEditor';
const HEALTH = { OK: 'Đang nhận tín hiệu', STALE: '⚠ Mất tín hiệu', UNKNOWN: 'Chưa có tín hiệu' };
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
    <section>
      <div className="mb-4 flex justify-between">
        <h1 className="text-xl font-semibold">Camera và vùng ghế</h1>
        <button className="btn-primary" onClick={() => setEditing('new')}>
          Thêm camera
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
            <article key={c.id} className="space-y-2 rounded-lg border bg-white p-4 text-sm">
              <h2 className="font-semibold">
                {c.name} · {c.code}
              </h2>
              <p>{c.status === 'DISABLED' ? 'Đã tắt' : HEALTH[c.health]}</p>
              <p>
                Nguồn: {c.sourceRefMasked}{' '}
                {c.sourceType === 'SIMULATED' && (
                  <span className="rounded bg-violet-100 px-1 text-violet-800">DEMO</span>
                )}
              </p>
              <p>Quan sát cuối: {c.lastSeenAt ? formatLocal(c.lastSeenAt) : 'Chưa có'}</p>
              <div className="flex flex-wrap gap-2">
                <button className="btn-secondary" onClick={() => setEditing(c)}>
                  Sửa cấu hình
                </button>
                <button className="btn-secondary" onClick={() => setRoiCamera(c)}>
                  Vùng ghế
                </button>
                <button
                  className="btn-secondary"
                  disabled={toggle.isPending}
                  onClick={() => toggle.mutate(c)}
                >
                  {c.status === 'ACTIVE' ? 'Tắt camera' : 'Bật camera'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {editing && (
        <CameraDialog camera={editing === 'new' ? null : editing} onClose={() => setEditing(null)} />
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
  const seats = useQuery({ queryKey: ['seat-states'], queryFn: () => apiFetch<SeatState[]>('/seat-states') });
  if (regions.isPending || seats.isPending)
    return (
      <Dialog title="Vùng ghế" onClose={onClose}>
        <LoadingState />
      </Dialog>
    );
  if (regions.isError || seats.isError)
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
  const [sourceType, setSourceType] = useState<Camera['sourceType']>(camera?.sourceType ?? 'SIMULATED');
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
    if ((!camera || camera.sourceType !== sourceType) && sourceType !== 'SIMULATED' && !sourceRef.trim())
      return setError('Cần nhập nguồn camera hoặc video');
    mutation.mutate();
  }
  return (
    <Dialog title={camera ? 'Sửa camera' : 'Thêm camera'} onClose={onClose}>
      <form onSubmit={submit} className="space-y-3 text-sm">
        {error && (
          <p role="alert" className="text-rose-700">
            {error}
          </p>
        )}
        <label className="label" htmlFor="cam-code">
          Mã camera
        </label>
        <input
          className="input"
          id="cam-code"
          value={code}
          disabled={!!camera}
          onChange={(e) => setCode(e.target.value)}
        />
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
        {camera && <p className="text-xs text-slate-500">Nguồn hiện tại: {camera.sourceRefMasked}</p>}
        <div className="flex justify-end">
          <button className="btn-primary" disabled={mutation.isPending}>
            Lưu camera
          </button>
        </div>
      </form>
    </Dialog>
  );
}
