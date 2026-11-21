import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { ApiError, apiFetch, newIdempotencyKey } from '../../api/client';
import { effectiveRule, useCustomers, usePricingRules } from '../../api/hooks';
import { Dialog } from '../../components/Dialog';
import { formatVnd } from '../../lib/format';

export function StartSessionDialog({ stationId, stationCode, zoneId, onClose }: { stationId: string; stationCode: string; zoneId: string; onClose: () => void }) {
  const qc = useQueryClient();
  const [key] = useState(newIdempotencyKey);
  const [q, setQ] = useState('');
  const [customerId, setCustomerId] = useState<string | null>(null);
  const customers = useCustomers(q.trim(), 1, 8);
  const rule = effectiveRule(usePricingRules(zoneId).data);
  const start = useMutation({
    mutationFn: () => apiFetch('/gaming-sessions', { method: 'POST', idempotencyKey: key, json: { stationId, customerId } }),
    onSuccess: () => {
      ['floor-plan', 'dashboard', 'sessions'].forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
      onClose();
    },
  });

  return (
    <Dialog title={`Mở phiên ${stationCode}`} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <p>
          Giá áp dụng: <strong>{rule ? `${formatVnd(rule.pricePerHourVnd)}/giờ` : '—'}</strong>
        </p>
        <label htmlFor="cust-search" className="label">
          Tìm khách (tên hoặc số điện thoại)
        </label>
        <input id="cust-search" className="input" value={q} maxLength={50} onChange={(e) => setQ(e.target.value)} />
        <fieldset className="max-h-48 space-y-1 overflow-y-auto">
          <legend className="sr-only">Chọn khách</legend>
          <label className="flex items-center gap-2">
            <input type="radio" name="customer" checked={customerId === null} onChange={() => setCustomerId(null)} />
            Khách vãng lai
          </label>
          {customers.data?.items.map((c) => (
            <label key={c.id} className="flex items-center gap-2">
              <input type="radio" name="customer" checked={customerId === c.id} onChange={() => setCustomerId(c.id)} />
              {c.displayName} {c.phone ? `· ${c.phone}` : ''} · {formatVnd(c.walletBalanceVnd)}
            </label>
          ))}
        </fieldset>
        {start.isError && (
          <p role="alert" className="rounded bg-rose-50 p-2 text-rose-700">
            {start.error instanceof ApiError ? start.error.message : 'Mở phiên thất bại'}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Hủy
          </button>
          <button type="button" className="btn-primary" disabled={start.isPending} onClick={() => start.mutate()}>
            Mở phiên
          </button>
        </div>
      </div>
    </Dialog>
  );
}
