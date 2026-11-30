import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Wallet } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { ApiError, apiFetch, newIdempotencyKey } from '../../api/client';
import type { Customer } from '../../api/types';
import { Dialog } from '../../components/Dialog';
import { formatVnd } from '../../lib/format';
import { QrTransferDialog } from '../payments/QrTransferDialog';
import { parseVnd, TOP_UP_AMOUNT_ERROR as AMOUNT_ERROR } from '../../lib/money';

export { parseVnd } from '../../lib/money';

export function TopUpDialog({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const qc = useQueryClient();
  const [key] = useState(newIdempotencyKey);
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'CASH' | 'DEMO_TRANSFER' | 'BANK_QR'>('CASH');
  const [qrId, setQrId] = useState<string | null>(null);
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
  const qr = useMutation({
    mutationFn: (amountVnd: number) => apiFetch<{ id: string }>(`/qr-payments/top-ups/${customer.id}`, {
      method: 'POST', idempotencyKey: key, json: { amountVnd },
    }),
    onSuccess: (data) => { setQrId(data.id); void qc.invalidateQueries({ queryKey: ['qr-transfers'] }); },
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    const n = parseVnd(amount);
    if (n === null) return setErr(AMOUNT_ERROR);
    setErr(null);
    if (method === 'BANK_QR') { if (!qr.isPending) qr.mutate(n); }
    else if (!mut.isPending && received) mut.mutate(n);
  }

  const QUICK_AMOUNTS = ['20.000', '50.000', '100.000', '200.000', '500.000'];

  if (qrId) return <QrTransferDialog id={qrId} onClose={onClose} />;

  if (mut.data) {
    return (
      <Dialog title="Nạp tiền thành công" onClose={onClose}>
        <div className="space-y-3.5 py-1 text-center text-xs">
          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg bg-brand/10 text-brand">
            <CheckCircle2 className="h-5 w-5" />
          </div>
          <div className="space-y-0.5">
            <h3 className="font-semibold text-slate-900 dark:text-zinc-100">
              Nạp tiền hoàn tất!
            </h3>
            <p className="text-slate-500 dark:text-zinc-400">
              {customer.displayName} — Số dư mới: <strong>{formatVnd(mut.data.balanceVnd)}</strong>
            </p>
          </div>
          <div className="flex justify-end pt-2">
            <button type="button" className="btn-primary w-full justify-center !py-2" onClick={onClose}>
              Đóng
            </button>
          </div>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title={`Nạp tiền — ${customer.displayName}`} onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-3.5 text-xs">
        {/* Balance preview card */}
        <div className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/[0.07] dark:bg-zinc-900/50">
          <span className="flex items-center gap-1.5 text-slate-500 dark:text-zinc-400">
            <Wallet className="h-3.5 w-3.5 text-blue-500" />
            <span>Số dư hiện tại:</span>
          </span>
          <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
            {formatVnd(customer.walletBalanceVnd)}
          </span>
        </div>

        {/* Amount Input */}
        <div>
          <label htmlFor="amount" className="label">
            Số tiền (VND)
          </label>
          <input
            id="amount"
            inputMode="numeric"
            className="input font-mono font-semibold"
            placeholder="Ví dụ: 50.000"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          {err && <p className="field-error">{err}</p>}

          {/* Quick preset chips */}
          <div className="mt-2 flex flex-wrap gap-1">
            {QUICK_AMOUNTS.map((val) => (
              <button
                key={val}
                type="button"
                className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-xs font-medium text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-white/[0.08] dark:bg-zinc-900/60 dark:text-zinc-300 dark:hover:bg-zinc-800"
                onClick={() => setAmount(val)}
              >
                +{val}
              </button>
            ))}
          </div>
        </div>

        {/* Method Select */}
        <div>
          <label htmlFor="method" className="label">
            Phương thức
          </label>
          <select
            id="method"
            className="input"
            value={method}
            disabled={mut.isPending || qr.isPending}
            onChange={(e) => { setMethod(e.target.value as typeof method); setReceived(false); }}
          >
            <option value="CASH">Tiền mặt</option>
            <option value="BANK_QR">Chuyển khoản QR</option>
            <option value="DEMO_TRANSFER">Chuyển khoản (giả lập demo)</option>
          </select>
        </div>

        {/* Confirmation checkbox */}
        {method !== 'BANK_QR' ? <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200/80 p-2.5 hover:bg-slate-50 dark:border-white/[0.07] dark:hover:bg-zinc-800/40">
          <input
            type="checkbox"
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-900"
            checked={received}
            onChange={(e) => setReceived(e.target.checked)}
          />
          <span className="font-medium text-slate-800 dark:text-zinc-200">
            Đã nhận đủ tiền
          </span>
        </label> : <p className="rounded-lg bg-brand/10 p-3 text-xs">Tạo mã QR để khách chuyển tiền. Ví chỉ được cộng sau khi nhân viên xác nhận tiền vào ngân hàng.</p>}

        {mut.isError && (
          <p role="alert" className="rounded-md bg-rose-50 p-2.5 font-medium text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">
            {mut.error instanceof ApiError ? mut.error.message : 'Nạp tiền thất bại'}
          </p>
        )}
        {qr.isError && <p role="alert" className="field-error">{qr.error instanceof ApiError ? qr.error.message : 'Không tạo được QR'}</p>}

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
          <button type="button" className="btn-secondary !py-1.5" onClick={onClose}>
            Hủy
          </button>
          <button
            type="submit"
            className="btn-primary !py-1.5"
            disabled={(method !== 'BANK_QR' && !received) || mut.isPending || qr.isPending}
          >
            {mut.isPending || qr.isPending ? 'Đang xử lý…' : method === 'BANK_QR' ? 'Tạo QR nạp ví' : 'Nạp tiền'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
