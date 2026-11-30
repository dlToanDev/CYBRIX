import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { ApiError, apiFetch, newIdempotencyKey } from '../../api/client';
import type { Settlement, SettlementPreview } from '../../api/types';
import { Dialog } from '../../components/Dialog';
import { ErrorState, LoadingState } from '../../components/States';
import { formatDuration, formatVnd } from '../../lib/format';
import { PaymentQrDialog } from '../payments/QrTransferDialog';

type Method = 'WALLET' | 'CASH' | 'DEFERRED' | 'BANK_QR';
const METHOD_LABEL: Record<Method, string> = { WALLET: 'Ví khách hàng', CASH: 'Tiền mặt', DEFERRED: 'Ghi nợ (trả sau)', BANK_QR: 'Chuyển khoản QR' };

export function EndSessionDialog({ sessionId, stationCode, hasCustomer, onClose }: { sessionId: string; stationCode: string; hasCustomer: boolean; onClose: () => void }) {
  const qc = useQueryClient();
  // Một key cho cả vòng đời dialog: bấm lại / mạng chập chờn vẫn cùng key → server không trừ 2 lần
  const [key] = useState(newIdempotencyKey);
  const sent = useRef(false);
  const [method, setMethod] = useState<Method>(hasCustomer ? 'WALLET' : 'DEFERRED');
  const [cashOk, setCashOk] = useState(false);
  const preview = useQuery({
    queryKey: ['preview-settlement', sessionId],
    queryFn: () => apiFetch<SettlementPreview>(`/gaming-sessions/${sessionId}/preview-settlement`),
  });
  const end = useMutation({
    mutationFn: () =>
      apiFetch<Settlement>(`/gaming-sessions/${sessionId}/end`, {
        method: 'POST',
        idempotencyKey: key,
        json: method === 'CASH' ? { paymentMethod: method, cashReceivedConfirmed: true } : { paymentMethod: method === 'BANK_QR' ? 'DEFERRED' : method },
      }),
    onSuccess: () => {
      ['floor-plan', 'dashboard', 'sessions', 'payments', 'customers'].forEach((k) => void qc.invalidateQueries({ queryKey: [k] }));
    },
    onSettled: () => {
      sent.current = false;
    },
  });

  const submit = () => {
    if (sent.current) return;
    sent.current = true;
    end.mutate();
  };
  const methods: Method[] = hasCustomer ? ['WALLET', 'CASH', 'BANK_QR', 'DEFERRED'] : ['CASH', 'BANK_QR', 'DEFERRED'];

  if (end.data) {
    const s = end.data;
    if (method === 'BANK_QR' && s.payment?.status === 'PENDING') return <PaymentQrDialog paymentId={s.payment.id} onClose={onClose} />;
    return (
      <Dialog title={`Đã kết thúc phiên ${stationCode}`} onClose={onClose}>
        {method === 'WALLET' && s.payment?.method === 'DEFERRED' && (
          <p role="alert" className="mb-3 rounded bg-amber-50 p-2 text-sm text-amber-900">
            Ví không đủ tiền — đã ghi nợ {formatVnd(s.amountDueVnd ?? s.totalAmountVnd)}. Thu tiền mặt ở mục "Khoản chờ thanh toán" (Phiên chơi).
          </p>
        )}
        <dl className="space-y-1 text-sm">
          <Row label="Thời lượng" value={formatDuration(s.activeSeconds)} />
          <Row label="Tổng tiền" value={formatVnd(s.totalAmountVnd)} />
          <Row label="Trạng thái" value={s.paymentStatus === 'CONFIRMED' ? 'Đã thanh toán' : 'Chờ thanh toán'} />
          {s.amountDueVnd !== undefined && <Row label="Còn nợ" value={formatVnd(s.amountDueVnd)} />}
          {s.walletBalanceVnd !== undefined && <Row label="Số dư ví" value={formatVnd(s.walletBalanceVnd)} />}
        </dl>
        <div className="mt-4 flex justify-end">
          <button type="button" className="btn-primary" onClick={onClose}>
            Đóng
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title={`Kết thúc phiên ${stationCode}`} onClose={onClose}>
      {preview.isPending ? (
        <LoadingState />
      ) : preview.isError ? (
        <ErrorState error={preview.error} onRetry={() => void preview.refetch()} />
      ) : (
        <div className="space-y-4">
          <dl className="space-y-1 text-sm">
            <Row label="Thời lượng" value={formatDuration(preview.data.activeSeconds)} />
            <Row label="Giá áp dụng" value={`${formatVnd(preview.data.priceSnapshotVnd)}/giờ`} />
            <Row label="Số tiền (máy chủ tính)" value={formatVnd(preview.data.estimatedAmountVnd)} strong />
            {preview.data.walletBalanceVnd !== undefined && <Row label="Số dư ví" value={formatVnd(preview.data.walletBalanceVnd)} />}
          </dl>
          <fieldset className="space-y-1 text-sm">
            <legend className="label">Phương thức thanh toán</legend>
            {methods.map((m) => (
              <label key={m} className="flex items-center gap-2">
                <input type="radio" name="method" value={m} checked={method === m} disabled={end.isPending} onChange={() => setMethod(m)} />
                {METHOD_LABEL[m]}
              </label>
            ))}
          </fieldset>
          {method === 'BANK_QR' && <p className="rounded-lg bg-brand/10 p-3 text-xs">Kết thúc phiên để chốt số tiền, sau đó tạo QR chuyển khoản. Hóa đơn chờ thanh toán đến khi nhân viên xác nhận tiền vào ngân hàng.</p>}
          {method === 'CASH' && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={cashOk} onChange={(e) => setCashOk(e.target.checked)} />
              Đã nhận đủ tiền mặt
            </label>
          )}
          {end.isError && (
            <p role="alert" className="rounded bg-rose-50 p-2 text-sm text-rose-700">
              {end.error instanceof ApiError ? end.error.message : 'Kết thúc phiên thất bại'}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={onClose}>
              Hủy
            </button>
            <button type="button" className="btn-primary" disabled={end.isPending || (method === 'CASH' && !cashOk)} onClick={submit}>
              Xác nhận
            </button>
          </div>
        </div>
      )}
    </Dialog>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-slate-600">{label}</dt>
      <dd className={strong ? 'font-semibold' : undefined}>{value}</dd>
    </div>
  );
}
