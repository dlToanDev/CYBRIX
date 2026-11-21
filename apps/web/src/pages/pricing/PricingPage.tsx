import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { usePricingRules, useZones } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { DataTable } from '../../components/DataTable';
import { Dialog } from '../../components/Dialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { formatLocal, formatVnd } from '../../lib/format';

export function PricingPage() {
  const { can } = useAuth();
  const zones = useZones();
  const rules = usePricingRules();
  const [editing, setEditing] = useState(false);
  const zoneName = (id: string) => zones.data?.find((z) => z.id === id)?.name ?? id;

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Bảng giá</h1>
        {can('pricing.manage') && (
          <button type="button" className="btn-primary" onClick={() => setEditing(true)}>
            Đổi giá
          </button>
        )}
      </div>
      {rules.isPending || zones.isPending ? (
        <LoadingState />
      ) : rules.isError ? (
        <ErrorState error={rules.error} onRetry={() => void rules.refetch()} />
      ) : rules.data.length === 0 ? (
        <EmptyState message="Chưa có bảng giá" />
      ) : (
        <DataTable
          caption="Lịch sử bảng giá"
          rows={rules.data}
          rowKey={(r) => r.id}
          columns={[
            { header: 'Khu', cell: (r) => zoneName(r.zoneId) },
            { header: 'Giá', cell: (r) => `${formatVnd(r.pricePerHourVnd)}/giờ` },
            { header: 'Hiệu lực từ', cell: (r) => formatLocal(r.startsAt) },
            { header: 'Đến', cell: (r) => (r.endsAt ? formatLocal(r.endsAt) : 'Hiện tại') },
          ]}
        />
      )}
      {editing && zones.data && <PriceDialog zones={zones.data} onClose={() => setEditing(false)} />}
    </section>
  );
}

function toLocalInput(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

function PriceDialog({ zones, onClose }: { zones: { id: string; name: string }[]; onClose: () => void }) {
  const qc = useQueryClient();
  const [zoneId, setZoneId] = useState(zones[0]?.id ?? '');
  const [price, setPrice] = useState('');
  const [startsAt, setStartsAt] = useState(() => toLocalInput(new Date(Date.now() + 60_000)));
  const [err, setErr] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: (pricePerHourVnd: number) =>
      apiFetch('/pricing-rules', { method: 'POST', json: { zoneId, pricePerHourVnd, startsAt: new Date(startsAt).toISOString() } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['pricing'] });
      onClose();
    },
    onError: (e) => setErr(e instanceof ApiError ? e.message : 'Đổi giá thất bại'),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    const n = price.replace(/[.\s]/g, '');
    const v = /^\d+$/.test(n) ? Number(n) : NaN;
    if (!(v >= 1 && v <= 1_000_000)) return setErr('Giá phải là số nguyên từ 1 đến 1.000.000 VND/giờ');
    if (Number.isNaN(new Date(startsAt).getTime())) return setErr('Thời điểm áp dụng không hợp lệ');
    mut.mutate(v);
  }
  return (
    <Dialog title="Đổi giá theo khu" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-3 text-sm">
        {err && (
          <p role="alert" className="rounded bg-rose-50 p-2 text-rose-700">
            {err}
          </p>
        )}
        <label htmlFor="p-zone" className="label">
          Khu
        </label>
        <select id="p-zone" className="input" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
          {zones.map((z) => (
            <option key={z.id} value={z.id}>
              {z.name}
            </option>
          ))}
        </select>
        <label htmlFor="p-price" className="label">
          Giá mới (VND/giờ)
        </label>
        <input id="p-price" inputMode="numeric" className="input" value={price} onChange={(e) => setPrice(e.target.value)} />
        <label htmlFor="p-start" className="label">
          Áp dụng từ
        </label>
        <input id="p-start" type="datetime-local" className="input" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        <p className="text-xs text-slate-500">Phiên đang chơi giữ nguyên giá lúc mở phiên.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Hủy
          </button>
          <button type="submit" className="btn-primary" disabled={mut.isPending}>
            Lưu
          </button>
        </div>
      </form>
    </Dialog>
  );
}
