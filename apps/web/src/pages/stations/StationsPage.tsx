import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Monitor, Plus } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { useStations, useZones } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { DataTable } from '../../components/DataTable';
import { Dialog } from '../../components/Dialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { StatusBadge } from '../../components/StatusBadge';
import { SetupActions } from './SetupActions';
import { ClientSetupButton } from './ClientSetupButton';

export function StationsPage() {
  const { can } = useAuth();
  const list = useStations();
  const [creating, setCreating] = useState(false);

  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="workspace-heading">
            Máy trạm
          </h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Danh sách thiết bị máy tính, phân bổ khu vực và tình trạng bảo trì
          </p>
        </div>
        {can('stations.manage') && (
          <button
            type="button"
            className="btn-primary !text-xs"
            onClick={() => setCreating(true)}
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm máy</span>
          </button>
        )}
      </div>

      <SetupActions />

      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.length === 0 ? (
        <EmptyState message="Chưa có máy nào" />
      ) : (
        <DataTable
          caption="Danh sách máy"
          rows={list.data}
          rowKey={(s) => s.id}
          columns={[
            {
              header: 'Máy khách',
              cell: (s) => <ClientSetupButton code={s.code} />,
            },
            {
              header: 'Mã',
              cell: (s) => (
                <span className="flex items-center gap-1.5 font-mono text-xs font-semibold text-slate-900 dark:text-white">
                  <Monitor className="h-3.5 w-3.5 text-blue-500" />
                  {s.code}
                </span>
              ),
            },
            {
              header: 'Tên',
              cell: (s) => (
                <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
                  {s.name}
                </span>
              ),
            },
            {
              header: 'Khu',
              cell: (s) => (
                <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-white/[0.05] dark:text-zinc-300 dark:ring-1 dark:ring-inset dark:ring-white/[0.08]">
                  {s.zone.name}
                </span>
              ),
            },
            {
              header: 'Ghế',
              cell: (s) => (
                <span className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                  {s.seat?.code ?? '—'}
                </span>
              ),
            },
            {
              header: 'Tình trạng',
              cell: (s) => (
                <StatusBadge
                  status={s.maintenanceStatus === 'MAINTENANCE' ? 'MAINTENANCE' : 'ACTIVE'}
                />
              ),
            },
            {
              header: 'Lý do',
              cell: (s) => (
                <span className="text-xs text-slate-500 dark:text-zinc-400">
                  {s.maintenanceReason ?? '—'}
                </span>
              ),
            },
          ]}
        />
      )}
      {creating && <CreateStationDialog onClose={() => setCreating(false)} />}
    </section>
  );
}

function CreateStationDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const zones = useZones();
  const [zoneId, setZoneId] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [err, setErr] = useState<string | null>(null);

  const mut = useMutation({
    mutationFn: () =>
      apiFetch('/stations', {
        method: 'POST',
        json: {
          zoneId: zoneId || zones.data?.[0]?.id,
          code: code.trim().toUpperCase(),
          name: name.trim(),
        },
      }),
    onSuccess: () => {
      ['stations', 'floor-plan'].forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
      onClose();
    },
    onError: (e) => setErr(e instanceof ApiError ? e.message : 'Tạo máy thất bại'),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!/^[A-Z0-9-]{2,16}$/.test(code.trim().toUpperCase()))
      return setErr('Mã máy 2–16 ký tự: chữ, số, dấu "-"');
    if (!name.trim()) return setErr('Vui lòng nhập tên máy');
    mut.mutate();
  }

  return (
    <Dialog title="Thêm máy" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-4 text-sm">
        {err && (
          <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
            {err}
          </p>
        )}
        <div>
          <label htmlFor="s-zone" className="label">
            Khu
          </label>
          <select
            id="s-zone"
            className="input"
            value={zoneId}
            onChange={(e) => setZoneId(e.target.value)}
          >
            {zones.data?.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="s-code" className="label">
            Mã máy
          </label>
          <input
            id="s-code"
            className="input font-mono uppercase"
            placeholder="Ví dụ: PC-25"
            value={code}
            onChange={(e) => setCode(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="s-name" className="label">
            Tên máy
          </label>
          <input
            id="s-name"
            className="input"
            placeholder="Ví dụ: Máy 25 - Gaming Zone"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-white/[0.08]">
          <button type="button" className="btn-secondary !text-xs" onClick={onClose}>
            Hủy
          </button>
          <button type="submit" className="btn-primary !text-xs font-semibold" disabled={mut.isPending}>
            {mut.isPending ? 'Đang tạo…' : 'Tạo'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
