import { useMutation, useQueryClient } from '@tanstack/react-query';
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

const PAY_LABEL: Record<string, string> = { CONFIRMED: 'Đã thanh toán', PENDING: 'Chờ thanh toán' };

export function SessionsPage() {
  const { can } = useAuth();
  const [status, setStatus] = useState<'ACTIVE' | 'ENDED'>('ACTIVE');
  const list = useSessions(status);
  const pending = usePayments('PENDING');
  const [confirming, setConfirming] = useState<Payment | null>(null);

  return (
    <section className="space-y-6">
      <div>
        <h1 className="mb-3 text-xl font-semibold">Phiên chơi</h1>
        <div role="tablist" className="mb-3 flex gap-2">
          {(['ACTIVE', 'ENDED'] as const).map((s) => (
            <button key={s} role="tab" aria-selected={status === s} type="button" className={status === s ? 'btn-primary' : 'btn-secondary'} onClick={() => setStatus(s)}>
              {s === 'ACTIVE' ? 'Đang mở' : 'Đã kết thúc'}
            </button>
          ))}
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
              { header: 'Máy', cell: (s) => s.station.code },
              { header: 'Khách', cell: (s) => s.customerName ?? 'Khách vãng lai' },
              { header: 'Bắt đầu', cell: (s) => formatLocal(s.startedAt) },
              { header: 'Trạng thái', cell: (s) => <StatusBadge status={s.status} /> },
              { header: 'Thời lượng', cell: (s) => (s.activeSeconds !== null ? formatDuration(s.activeSeconds) : '—') },
              { header: 'Tiền', cell: (s) => (s.totalAmountVnd !== null ? <MoneyText vnd={s.totalAmountVnd} /> : '—') },
              { header: 'Thanh toán', cell: (s) => (s.paymentStatus ? PAY_LABEL[s.paymentStatus] : '—') },
            ]}
          />
        )}
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold">Khoản chờ thanh toán</h2>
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
              { header: 'Máy', cell: (p) => p.stationCode ?? '—' },
              { header: 'Khách', cell: (p) => p.customerName ?? 'Khách vãng lai' },
              { header: 'Tạo lúc', cell: (p) => formatLocal(p.createdAt) },
              { header: 'Số tiền', cell: (p) => <MoneyText vnd={p.amountVnd} /> },
              {
                header: 'Thao tác',
                cell: (p) =>
                  can('payments.confirm') ? (
                    <button type="button" className="btn-secondary" onClick={() => setConfirming(p)}>
                      Xác nhận đã thu
                    </button>
                  ) : null,
              },
            ]}
          />
        )}
      </div>
      {confirming && <ConfirmPaymentDialog payment={confirming} onClose={() => setConfirming(null)} />}
    </section>
  );
}

function ConfirmPaymentDialog({ payment, onClose }: { payment: Payment; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [key] = useState(newIdempotencyKey);
  const [ok, setOk] = useState(false);
  const mut = useMutation({
    mutationFn: () => apiFetch(`/payments/${payment.id}/confirm`, { method: 'POST', idempotencyKey: key, json: { method: 'CASH', cashReceivedConfirmed: true } }),
    onSuccess: () => {
      toast('success', 'Đã xác nhận thanh toán');
      ['payments', 'sessions', 'dashboard'].forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
      onClose();
    },
    onError: (e) => toast('error', e instanceof ApiError ? e.message : 'Xác nhận thất bại'),
  });
  return (
    <Dialog title="Xác nhận thu tiền mặt" onClose={onClose}>
      <p className="mb-1 text-sm font-medium">
        {payment.stationCode ?? '—'} · {payment.customerName ?? 'Khách vãng lai'}
      </p>
      <p className="mb-3 text-sm">
        Số tiền: <MoneyText vnd={payment.amountVnd} />
      </p>
      <label className="mb-4 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} />
        Đã nhận đủ tiền mặt
      </label>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={onClose}>
          Hủy
        </button>
        <button type="button" className="btn-primary" disabled={!ok || mut.isPending} onClick={() => mut.mutate()}>
          Xác nhận
        </button>
      </div>
    </Dialog>
  );
}
