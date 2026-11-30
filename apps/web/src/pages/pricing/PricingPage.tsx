import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Edit3 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { usePricingRules, useZones } from '../../api/hooks';
import { useAuth } from '../../auth/AuthProvider';
import { DataTable } from '../../components/DataTable';
import { Dialog } from '../../components/Dialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { formatLocal, formatVnd } from '../../lib/format';
import { PosterPreview } from '../../components/ClubMedia';

export function PricingPage() {
  const { can } = useAuth();
  const zones = useZones();
  const rules = usePricingRules();
  const [editing, setEditing] = useState(false);
  const zoneName = (id: string) => zones.data?.find((z) => z.id === id)?.name ?? id;

  return (
    <section className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="workspace-heading">Bảng giá</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Biểu phí dịch vụ theo giờ của từng khu vực máy trạm trong phòng game
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <PosterPreview item="pricing" label="Xem ấn phẩm bảng giá" />
          {can('pricing.manage') && (
            <button type="button" className="btn-primary !text-xs" onClick={() => setEditing(true)}>
              <Edit3 className="h-3.5 w-3.5" />
              <span>Đổi giá</span>
            </button>
          )}
        </div>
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
            {
              header: 'Khu',
              cell: (r) => (
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {zoneName(r.zoneId)}
                </span>
              ),
            },
            {
              header: 'Giá',
              cell: (r) => (
                <span className="font-mono text-xs font-bold text-blue-600 dark:text-blue-400">
                  {formatVnd(r.pricePerHourVnd)}/giờ
                </span>
              ),
            },
            {
              header: 'Hiệu lực từ',
              cell: (r) => (
                <span className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                  {formatLocal(r.startsAt)}
                </span>
              ),
            },
            {
              header: 'Đến',
              cell: (r) => (
                <span className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                  {r.endsAt ? formatLocal(r.endsAt) : 'Hiện tại'}
                </span>
              ),
            },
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
      apiFetch('/pricing-rules', {
        method: 'POST',
        json: { zoneId, pricePerHourVnd, startsAt: new Date(startsAt).toISOString() },
      }),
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
      <form onSubmit={submit} noValidate className="space-y-4 text-sm">
        {err && (
          <p
            role="alert"
            className="rounded-lg bg-rose-50 p-3 text-xs font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
          >
            {err}
          </p>
        )}
        <div>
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
        </div>
        <div>
          <label htmlFor="p-price" className="label">
            Giá mới (VND/giờ)
          </label>
          <input
            id="p-price"
            inputMode="numeric"
            placeholder="Ví dụ: 15.000"
            className="input font-mono font-bold"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="p-start" className="label">
            Áp dụng từ
          </label>
          <input
            id="p-start"
            type="datetime-local"
            className="input"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
          />
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Phiên đang chơi giữ nguyên giá lúc mở phiên.
        </p>
        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100 dark:border-white/[0.08]">
          <button type="button" className="btn-secondary !text-xs" onClick={onClose}>
            Hủy
          </button>
          <button type="submit" className="btn-primary !text-xs font-semibold" disabled={mut.isPending}>
            {mut.isPending ? 'Đang lưu…' : 'Lưu'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
