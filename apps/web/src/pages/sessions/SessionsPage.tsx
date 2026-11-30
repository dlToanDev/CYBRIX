import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Banknote,
  Clock,
  DollarSign,
  History,
  Monitor,
  QrCode,
  PlayCircle,
  User,
} from 'lucide-react';
import { useState } from 'react';
import { ApiError, apiFetch, newIdempotencyKey } from '../../api/client';
import { usePayments, useSessions } from '../../api/hooks';
import type { Payment } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { DataTable } from '../../components/DataTable';
import { Dialog } from '../../components/Dialog';
import { MoneyText } from '../../components/MoneyText';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../components/Toast';
import { formatDuration, formatLocal } from '../../lib/format';
import { PaymentQrDialog } from '../payments/QrTransferDialog';

const PAY_LABEL: Record<string, string> = {
  CONFIRMED: 'Đã thanh toán',
  PENDING: 'Chờ thanh toán',
};

export function SessionsPage() {
  const { can } = useAuth();
  const [status, setStatus] = useState<'ACTIVE' | 'ENDED'>('ACTIVE');
  const list = useSessions(status);
  const pending = usePayments('PENDING');
  const [confirming, setConfirming] = useState<Payment | null>(null);
  const [qrPayment, setQrPayment] = useState<string | null>(null);

  return (
    <section className="space-y-6">
      {/* Sessions Section */}
      <div className="space-y-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="workspace-heading">
              Phiên chơi
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
              Quản lý và tra cứu các phiên sử dụng máy trạm thời gian thực
            </p>
          </div>

          {/* Tab Selector */}
          <div
            role="tablist"
            className="flex rounded-lg border border-slate-200/80 bg-slate-100/70 p-0.5 dark:border-white/[0.07] dark:bg-zinc-900/60"
          >
            {(['ACTIVE', 'ENDED'] as const).map((s) => (
              <button
                key={s}
                role="tab"
                aria-selected={status === s}
                type="button"
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                  status === s
                    ? 'bg-white text-blue-600 shadow-2xs dark:bg-zinc-800 dark:text-blue-400'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
                onClick={() => setStatus(s)}
              >
                {s === 'ACTIVE' ? (
                  <>
                    <PlayCircle className="h-3 w-3 text-emerald-500" />
                    <span>Đang mở</span>
                  </>
                ) : (
                  <>
                    <History className="h-3 w-3 text-slate-400" />
                    <span>Đã kết thúc</span>
                  </>
                )}
              </button>
            ))}
          </div>
        </div>

        {list.isPending ? (
          <LoadingState />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : list.data.items.length === 0 ? (
          <EmptyState message="Không có phiên nào" />
        ) : (
          <DataTable
            caption="Danh sách phiên"
            rows={list.data.items}
            rowKey={(s) => s.id}
            columns={[
              {
                header: 'Máy',
                cell: (s) => (
                  <span className="flex items-center gap-1.5 font-mono font-semibold text-slate-900 dark:text-zinc-100">
                    <Monitor className="h-3.5 w-3.5 text-slate-400" />
                    {s.station.code}
                  </span>
                ),
              },
              {
                header: 'Khách',
                cell: (s) => (
                  <span className="flex items-center gap-1.5 font-medium">
                    <User className="h-3 w-3 text-blue-500" />
                    {s.customerName ?? 'Khách vãng lai'}
                  </span>
                ),
              },
              {
                header: 'Bắt đầu',
                cell: (s) => (
                  <span className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                    {formatLocal(s.startedAt)}
                  </span>
                ),
              },
              {
                header: 'Trạng thái',
                cell: (s) => <StatusBadge status={s.status} />,
              },
              {
                header: 'Thời lượng',
                cell: (s) =>
                  s.activeSeconds !== null ? (
                    <span className="inline-flex items-center gap-1 font-mono font-medium text-slate-700 dark:text-zinc-300">
                      <Clock className="h-3 w-3 text-slate-400" />
                      {formatDuration(s.activeSeconds)}
                    </span>
                  ) : (
                    '—'
                  ),
              },
              {
                header: 'Tiền',
                cell: (s) =>
                  s.totalAmountVnd !== null ? <MoneyText vnd={s.totalAmountVnd} /> : '—',
              },
              {
                header: 'Thanh toán',
                cell: (s) =>
                  s.paymentStatus ? (
                    <span
                      className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
                        s.paymentStatus === 'CONFIRMED'
                          ? 'bg-emerald-500/10 text-emerald-700 ring-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20'
                          : 'bg-amber-500/10 text-amber-700 ring-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/20'
                      }`}
                    >
                      {PAY_LABEL[s.paymentStatus]}
                    </span>
                  ) : (
                    '—'
                  ),
              },
            ]}
          />
        )}
      </div>

      {/* Pending Payments Section */}
      <div className="space-y-3.5 rounded-xl border border-slate-200/80 bg-white p-5 shadow-xs dark:border-white/[0.07] dark:bg-[var(--surface)]">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
            <DollarSign className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Khoản chờ thanh toán
            </h2>
            <p className="text-xs text-slate-400 dark:text-zinc-500">
              Các hóa đơn phiên đã kết thúc chưa thanh toán hoặc nợ
            </p>
          </div>
        </div>

        {pending.isPending ? (
          <LoadingState />
        ) : pending.isError ? (
          <ErrorState error={pending.error} onRetry={() => void pending.refetch()} />
        ) : pending.data.items.length === 0 ? (
          <EmptyState message="Không có khoản nào đang chờ" />
        ) : (
          <DataTable
            caption="Khoản chờ thanh toán"
            rows={pending.data.items}
            rowKey={(p) => p.id}
            columns={[
              {
                header: 'Máy',
                cell: (p) => (
                  <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                    {p.stationCode ?? '—'}
                  </span>
                ),
              },
              {
                header: 'Khách',
                cell: (p) => (
                  <span className="font-medium text-slate-800 dark:text-zinc-200">
                    {p.customerName ?? 'Khách vãng lai'}
                  </span>
                ),
              },
              {
                header: 'Tạo lúc',
                cell: (p) => (
                  <span className="font-mono text-xs text-slate-500 dark:text-zinc-400">
                    {formatLocal(p.createdAt)}
                  </span>
                ),
              },
              {
                header: 'Số tiền',
                cell: (p) => (
                  <span className="font-mono font-semibold text-amber-600 dark:text-amber-400">
                    <MoneyText vnd={p.amountVnd} />
                  </span>
                ),
              },
              {
                header: 'Thao tác',
                cell: (p) =>
                  can('payments.confirm') ? (
                    <div className="flex flex-wrap gap-2"><button type="button" className="btn-secondary !py-1 !px-2.5 !text-xs" onClick={() => setQrPayment(p.id)}><QrCode className="h-3 w-3" />Thanh toán QR</button><button
                      type="button"
                      className="btn-secondary !py-1 !px-2.5 !text-xs font-medium"
                      onClick={() => setConfirming(p)}
                    >
                      <Banknote className="h-3 w-3 text-emerald-600 dark:text-emerald-400" />
                      <span>Xác nhận đã thu</span>
                    </button></div>
                  ) : null,
              },
            ]}
          />
        )}
      </div>

      {confirming && (
        <ConfirmPaymentDialog payment={confirming} onClose={() => setConfirming(null)} />
      )}
      {qrPayment && <PaymentQrDialog key={qrPayment} paymentId={qrPayment} onClose={() => setQrPayment(null)} />}
    </section>
  );
}

function ConfirmPaymentDialog({
  payment,
  onClose,
}: {
  payment: Payment;
  onClose: () => void;
}) {
  const qc = useQueryClient();
  const toast = useToast();
  const [key] = useState(newIdempotencyKey);
  const [ok, setOk] = useState(false);
  const mut = useMutation({
    mutationFn: () =>
      apiFetch(`/payments/${payment.id}/confirm`, {
        method: 'POST',
        idempotencyKey: key,
        json: { method: 'CASH', cashReceivedConfirmed: true },
      }),
    onSuccess: () => {
      toast('success', 'Đã xác nhận thanh toán');
      ['payments', 'sessions', 'dashboard'].forEach(
        (k) => void qc.invalidateQueries({ queryKey: [k] }),
      );
      onClose();
    },
    onError: (e) => toast('error', e instanceof ApiError ? e.message : 'Xác nhận thất bại'),
  });

  return (
    <Dialog title="Xác nhận thu tiền mặt" onClose={onClose}>
      <div className="space-y-3.5 text-xs text-slate-700 dark:text-zinc-300">
        <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3.5 dark:border-white/[0.07] dark:bg-zinc-900/50">
          <p className="font-semibold text-slate-900 dark:text-zinc-100">
            {payment.stationCode ?? '—'} · {payment.customerName ?? 'Khách vãng lai'}
          </p>
          <div className="mt-2 flex items-center justify-between text-sm">
            <span className="text-slate-500 dark:text-zinc-400">Số tiền:</span>
            <span className="font-mono text-base font-bold text-emerald-600 dark:text-emerald-400">
              <MoneyText vnd={payment.amountVnd} />
            </span>
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200/80 p-2.5 hover:bg-slate-50 dark:border-white/[0.07] dark:hover:bg-zinc-800/40">
          <input
            type="checkbox"
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-zinc-700 dark:bg-zinc-900"
            checked={ok}
            onChange={(e) => setOk(e.target.checked)}
          />
          <span className="font-medium text-slate-800 dark:text-zinc-200">
            Đã nhận đủ tiền mặt
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
          <button type="button" className="btn-secondary !py-1.5" onClick={onClose}>
            Hủy
          </button>
          <button
            type="button"
            className="btn-primary !py-1.5"
            disabled={!ok || mut.isPending}
            onClick={() => mut.mutate()}
          >
            {mut.isPending ? 'Đang xác nhận…' : 'Xác nhận'}
          </button>
        </div>
      </div>
    </Dialog>
  );
}
