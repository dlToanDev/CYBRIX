import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { useStations, useZones } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { DataTable } from '../../components/DataTable';
import { Dialog } from '../../components/Dialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { StatusBadge } from '../../components/StatusBadge';

export function StationsPage() {
  const { can } = useAuth();
  const list = useStations();
  const [creating, setCreating] = useState(false);
  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Máy trạm</h1>
        {can('stations.manage') && (
          <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
            Thêm máy
          </button>
        )}
      </div>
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
            { header: 'Mã', cell: (s) => s.code },
            { header: 'Tên', cell: (s) => s.name },
            { header: 'Khu', cell: (s) => s.zone.name },
            { header: 'Ghế', cell: (s) => s.seat?.code ?? '—' },
            { header: 'Tình trạng', cell: (s) => <StatusBadge status={s.maintenanceStatus === 'MAINTENANCE' ? 'MAINTENANCE' : 'ACTIVE'} /> },
            { header: 'Lý do', cell: (s) => s.maintenanceReason ?? '—' },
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
    mutationFn: () => apiFetch('/stations', { method: 'POST', json: { zoneId: zoneId || zones.data?.[0]?.id, code: code.trim().toUpperCase(), name: name.trim() } }),
    onSuccess: () => {
      ['stations', 'floor-plan'].forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
      onClose();
    },
    onError: (e) => setErr(e instanceof ApiError ? e.message : 'Tạo máy thất bại'),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!/^[A-Z0-9-]{2,16}$/.test(code.trim().toUpperCase())) return setErr('Mã máy 2–16 ký tự: chữ, số, dấu "-"');
    if (!name.trim()) return setErr('Vui lòng nhập tên máy');
    mut.mutate();
  }
  return (
    <Dialog title="Thêm máy" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-3 text-sm">
        {err && (
          <p role="alert" className="rounded bg-rose-50 p-2 text-rose-700">
            {err}
          </p>
        )}
        <label htmlFor="s-zone" className="label">
          Khu
        </label>
        <select id="s-zone" className="input" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
          {zones.data?.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
            </option>
          ))}
        </select>
        <label htmlFor="s-code" className="label">
          Mã máy
        </label>
        <input id="s-code" className="input" value={code} onChange={(e) => setCode(e.target.value)} />
        <label htmlFor="s-name" className="label">
          Tên máy
        </label>
        <input id="s-name" className="input" value={name} onChange={(e) => setName(e.target.value)} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Hủy
          </button>
          <button type="submit" className="btn-primary" disabled={mut.isPending}>
            Tạo
          </button>
        </div>
      </form>
    </Dialog>
  );
}
