import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Clock3, Monitor, Receipt, X } from 'lucide-react';
import { useState } from 'react';
import { ApiError, apiFetch, newIdempotencyKey } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { formatLocal, formatVnd } from '../../lib/format';
import { NEXT_STATUS, ORDER_LABEL, type ServiceOrder, type ServiceOrderStatus } from './types';

export function OrderCard({ order }: { order: ServiceOrder }) {
  const { can } = useAuth();
  const staff = can('orders.manage');
  const qc = useQueryClient();
  const [confirm, setConfirm] = useState<'cancel' | 'cash' | null>(null);
  const [reason, setReason] = useState('');
  const [cashKey] = useState(newIdempotencyKey);
  const update = useMutation({
    mutationFn: (status: ServiceOrderStatus) =>
      apiFetch<ServiceOrder>(`/orders/${order.id}/status`, {
        method: 'PATCH',
        json: { status, version: order.version, ...(status === 'CANCELLED' ? { reason } : {}) },
      }),
    onSuccess: () => {
      setConfirm(null);
      void qc.invalidateQueries({ queryKey: ['orders'] });
      void qc.invalidateQueries({ queryKey: ['floor-plan'] });
    },
    onError: () => void qc.invalidateQueries({ queryKey: ['orders'] }),
  });
  const cash = useMutation({
    mutationFn: () =>
      apiFetch<ServiceOrder>(`/orders/${order.id}/confirm-cash`, {
        method: 'POST',
        idempotencyKey: cashKey,
        json: { cashReceivedConfirmed: true },
      }),
    onSuccess: () => {
      setConfirm(null);
      void qc.invalidateQueries({ queryKey: ['orders'] });
      void qc.invalidateQueries({ queryKey: ['dashboard'] });
    },
  });
  const busy = update.isPending || cash.isPending;
  const error = update.error ?? cash.error;
  const canCancel = staff ? !['SERVED', 'CANCELLED'].includes(order.status) : order.status === 'PENDING';
  const next = NEXT_STATUS[order.status];
  const tone =
    order.status === 'CANCELLED'
      ? 'bg-slate-500/10 text-slate-500'
      : order.status === 'SERVED'
        ? 'bg-emerald-500/10 text-success'
        : 'bg-amber-500/10 text-amber-700 dark:text-amber-300';

  return (
    <article className="workspace-panel overflow-hidden" aria-label={`Đơn ${order.code}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--line)] p-4">
        <div>
          <div className="flex items-center gap-2">
            <strong className="font-mono text-sm">{order.code}</strong>
            <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>
              {ORDER_LABEL[order.status]}
            </span>
          </div>
          <p className="mt-2 flex items-center gap-2 text-xs text-slate-500">
            <Monitor className="h-3.5 w-3.5" />
            {order.stationCode} · {order.customerName}
          </p>
        </div>
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <Clock3 className="h-3.5 w-3.5" />
          {formatLocal(order.createdAt)}
        </p>
      </div>
      <div className="space-y-3 p-4">
        <ul className="space-y-2">
          {order.items.map((i) => (
            <li key={i.id} className="flex items-start justify-between gap-3 text-sm">
              <span>
                <strong className="mr-2 text-brand">{i.quantity}×</strong>
                {i.name}
              </span>
              <span className="shrink-0 tabular-nums">{formatVnd(i.unitPriceVnd * i.quantity)}</span>
            </li>
          ))}
        </ul>
        {order.note && (
          <p className="whitespace-pre-wrap break-words rounded-lg bg-amber-500/10 p-3 text-xs">
            <strong>Ghi chú: </strong>
            {order.note}
          </p>
        )}
        {order.cancellationReason && (
          <p className="text-xs text-slate-500">Lý do hủy: {order.cancellationReason}</p>
        )}
        <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
          <span className="text-xs text-slate-500">
            {order.paymentStatus === 'PAID'
              ? 'Đã thu tiền mặt'
              : order.paymentStatus === 'VOID'
                ? 'Đã hủy · Không thu tiền'
                : 'Chưa thanh toán · Thu tại quầy'}
          </span>
          <strong className="text-lg tabular-nums">{formatVnd(order.totalVnd)}</strong>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          {canCancel && (
            <button className="btn-secondary text-xs" disabled={busy} onClick={() => setConfirm('cancel')}>
              <X className="h-3.5 w-3.5" />
              Hủy đơn
            </button>
          )}
          {staff && next && (
            <button
              className="btn-primary text-xs"
              disabled={busy}
              onClick={() => update.mutate(next.status)}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {next.label}
            </button>
          )}
          {staff && can('payments.confirm') && order.status === 'SERVED' && !order.paidAt && (
            <button className="btn-primary text-xs" disabled={busy} onClick={() => setConfirm('cash')}>
              <Receipt className="h-3.5 w-3.5" />
              Xác nhận thu tiền
            </button>
          )}
        </div>
        {error && (
          <p role="alert" className="field-error">
            {error instanceof ApiError ? error.message : 'Thao tác thất bại, hãy thử lại'}
          </p>
        )}
      </div>
      {confirm && (
        <ConfirmDialog
          title={confirm === 'cancel' ? `Hủy đơn ${order.code}?` : `Thu tiền đơn ${order.code}`}
          message={
            confirm === 'cash' ? (
              `Xác nhận bạn đã nhận đủ ${formatVnd(order.totalVnd)} tiền mặt. Tiền món được thu riêng với tiền giờ chơi.`
            ) : (
              <label className="block space-y-2">
                Lý do hủy (không bắt buộc)
                <textarea
                  aria-label="Lý do hủy đơn"
                  className="input mt-2"
                  maxLength={300}
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  disabled={busy}
                />
              </label>
            )
          }
          confirmLabel={confirm === 'cash' ? `Đã thu ${formatVnd(order.totalVnd)}` : 'Xác nhận hủy đơn'}
          danger={confirm === 'cancel'}
          busy={busy}
          onCancel={() => {
            if (!busy) setConfirm(null);
          }}
          onConfirm={() => (confirm === 'cash' ? cash.mutate() : update.mutate('CANCELLED'))}
        />
      )}
    </article>
  );
}
