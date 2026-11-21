import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { ApiError, apiFetch, newIdempotencyKey } from '../../api/client';
import type { Customer } from '../../api/types';
import { Dialog } from '../../components/Dialog';
import { formatVnd } from '../../lib/format';

const AMOUNT_ERROR = 'Số tiền phải là số nguyên từ 1.000 đến 10.000.000';

/** "50.000" / "50 000" / "50000" → 50000; không hợp lệ → null. */
export function parseVnd(input: string): number | null {
  const s = input.replace(/[.\s]/g, '');
  if (!/^\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isSafeInteger(n) && n >= 1_000 && n <= 10_000_000 ? n : null;
}

export function TopUpDialog({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const qc = useQueryClient();
  const [key] = useState(newIdempotencyKey);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'CASH' | 'DEMO_TRANSFER'>('CASH');
  const [received, setReceived] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: (amountVnd: number) =>
      apiFetch<{ balanceVnd: number }>(`/wallets/${customer.id}/top-ups`, {
        method: 'POST',
        idempotencyKey: key,
        json: { amountVnd, method, cashReceivedConfirmed: true },
      }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['customers'] }),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    const n = parseVnd(amount);
    if (n === null) return setErr(AMOUNT_ERROR);
    setErr(null);
    if (!mut.isPending) mut.mutate(n);
  }

  if (mut.data) {
    return (
      <Dialog title="Nạp tiền thành công" onClose={onClose}>
        <p className="text-sm">
          {customer.displayName} — Số dư mới: <strong>{formatVnd(mut.data.balanceVnd)}</strong>
        </p>
        <div className="mt-4 flex justify-end">
          <button type="button" className="btn-primary" onClick={onClose}>
            Đóng
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title={`Nạp tiền — ${customer.displayName}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-3 text-sm">
        <p>Số dư hiện tại: {formatVnd(customer.walletBalanceVnd)}</p>
        <div>
          <label htmlFor="amount" className="label">
            Số tiền (VND)
          </label>
          <input id="amount" inputMode="numeric" className="input" value={amount} onChange={(e) => setAmount(e.target.value)} />
          {err && <p className="field-error">{err}</p>}
        </div>
        <div>
          <label htmlFor="method" className="label">
            Phương thức
          </label>
          <select id="method" className="input" value={method} onChange={(e) => setMethod(e.target.value as 'CASH' | 'DEMO_TRANSFER')}>
            <option value="CASH">Tiền mặt</option>
            <option value="DEMO_TRANSFER">Chuyển khoản (giả lập demo)</option>
          </select>
        </div>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={received} onChange={(e) => setReceived(e.target.checked)} />
          Đã nhận đủ tiền
        </label>
        {mut.isError && (
          <p role="alert" className="rounded bg-rose-50 p-2 text-rose-700">
            {mut.error instanceof ApiError ? mut.error.message : 'Nạp tiền thất bại'}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Hủy
          </button>
          <button type="submit" className="btn-primary" disabled={!received || mut.isPending}>
            Nạp tiền
          </button>
        </div>
      </form>
    </Dialog>
  );
}
