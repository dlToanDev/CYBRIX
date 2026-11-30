import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Copy, Download, QrCode, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { ApiError, apiFetch, newIdempotencyKey } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { Dialog } from '../../components/Dialog';
import { ErrorState, LoadingState } from '../../components/States';
import { formatVnd } from '../../lib/format';
import type { QrTransfer } from './types';

const message = (e: unknown) =>
  e instanceof ApiError ? e.message : 'Không thực hiện được thao tác, hãy thử lại';

export function QrTransferDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { can, user } = useAuth();
  const customer = user?.role === 'CUSTOMER';
  const qc = useQueryClient();
  const [key] = useState(newIdempotencyKey);
  const [received, setReceived] = useState(false);
  const [bankReference, setBankReference] = useState('');
  const [cancelCheck, setCancelCheck] = useState(false);
  const [copied, setCopied] = useState('');
  const [copyError, setCopyError] = useState('');
  const queryKey = ['qr-transfer', id, user?.id];
  const q = useQuery({
    queryKey,
    queryFn: () => apiFetch<QrTransfer>(customer ? `/me/top-ups/${id}` : `/qr-payments/${id}`),
    refetchInterval: (query) =>
      query.state.data?.status === 'CONFIRMED' || query.state.data?.status === 'CANCELLED'
        ? false
        : customer
          ? 5000
          : 15_000,
    staleTime: 0,
  });
  const confirmed = q.data?.status === 'CONFIRMED';
  useEffect(() => {
    if (!customer || !confirmed) return;
    for (const key of ['my-account', 'my-transactions', 'my-top-ups', 'client-current']) {
      void qc.invalidateQueries({ queryKey: [key, user?.id] });
    }
  }, [customer, confirmed, id, qc, user?.id]);
  const refresh = () => {
    for (const k of [
      'qr-transfer',
      'qr-transfers',
      'customers',
      'customer-detail',
      'customer-transactions',
      'customer-sessions',
      'payments',
      'sessions',
      'dashboard',
      'my-account',
      'my-transactions',
      'my-sessions',
    ]) {
      void qc.invalidateQueries({ queryKey: [k] });
    }
  };
  const confirm = useMutation({
    mutationFn: () =>
      apiFetch<QrTransfer>(`/qr-payments/${id}/confirm`, {
        method: 'POST',
        idempotencyKey: key,
        json: { transferReceivedConfirmed: true, bankReference: bankReference.trim() },
      }),
    onSuccess: (data) => {
      qc.setQueryData(queryKey, data);
      refresh();
    },
  });
  const cancel = useMutation({
    mutationFn: () => apiFetch<QrTransfer>(`/qr-payments/${id}/cancel`, { method: 'POST' }),
    onSuccess: (data) => {
      qc.setQueryData(queryKey, data);
      refresh();
      setCancelCheck(false);
    },
  });
  const busy = confirm.isPending || cancel.isPending;
  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      setCopyError('');
    } catch {
      setCopyError('Không sao chép được. Bạn có thể chọn và sao chép thông tin bên dưới.');
    }
  }

  return (
    <Dialog title={customer ? 'Nạp tiền bằng QR' : 'Thanh toán chuyển khoản QR'} onClose={onClose}>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <div className="space-y-4 text-sm">
          <div className="text-center">
            <p className="font-semibold">
              {q.data.kind === 'TOP_UP' ? 'Nạp ví' : `Tiền phiên ${q.data.stationCode ?? ''}`} ·{' '}
              {q.data.customerName ?? 'Khách vãng lai'}
            </p>
            <p className="mt-1 text-2xl font-bold text-emerald-700 dark:text-emerald-400">
              {formatVnd(q.data.amountVnd)}
            </p>
          </div>
          {q.data.status === 'CONFIRMED' ? (
            <div
              role="status"
              className="rounded-lg bg-emerald-500/10 p-4 text-center text-emerald-700 dark:text-emerald-400"
            >
              <CheckCircle2 className="mx-auto mb-2 h-7 w-7" />
              <strong>{customer ? 'Nạp tiền thành công' : 'Đã xác nhận nhận tiền'}</strong>
              {customer && (
                <p className="mt-1 text-xs">Đã cộng {formatVnd(q.data.amountVnd)} vào ví của bạn.</p>
              )}
              <p className="mt-1 break-all text-xs">Mã ngân hàng: {q.data.bankReference}</p>
            </div>
          ) : q.data.status === 'CANCELLED' ? (
            <p role="status" className="rounded-lg bg-slate-500/10 p-3">
              {customer
                ? 'Yêu cầu đã hủy. Nếu bạn đã chuyển tiền, vui lòng liên hệ quầy để kiểm tra.'
                : 'Yêu cầu QR đã hủy. Nếu khách đã chuyển tiền, cần đối soát riêng tại quầy.'}
            </p>
          ) : !q.data.canPay ? (
            <p role="alert" className="rounded-lg bg-amber-500/10 p-3">
              Hóa đơn đã được thanh toán bằng phương thức khác. Không chuyển thêm tiền vào mã này.
            </p>
          ) : (
            <>
              {q.data.qrDataUrl && (
                <div className="mx-auto w-fit rounded-xl border border-slate-200 bg-white p-2">
                  <img
                    src={q.data.qrDataUrl}
                    alt={`Mã QR chuyển ${formatVnd(q.data.amountVnd)}`}
                    className="h-56 w-56"
                  />
                </div>
              )}
              <p className="text-center text-xs text-slate-500">
                Mở ứng dụng ngân hàng, quét mã và kiểm tra tên người nhận trước khi chuyển.
              </p>
            </>
          )}
          <dl className="space-y-2 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-xs">
            <Info label="Ngân hàng" value={q.data.bankName} />
            <Info label="Chủ tài khoản" value={q.data.accountName} />
            <Info label="Số tài khoản" value={q.data.accountNumber} />
            <Info label="Nội dung chuyển khoản" value={q.data.reference} />
          </dl>
          {q.data.canPay && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn-secondary text-xs"
                onClick={() => void copy(q.data.accountNumber, 'số tài khoản')}
              >
                <Copy className="h-3.5 w-3.5" />
                Sao chép STK
              </button>
              <button
                type="button"
                className="btn-secondary text-xs"
                onClick={() => void copy(q.data.reference, 'nội dung')}
              >
                <Copy className="h-3.5 w-3.5" />
                Sao chép nội dung
              </button>
              {q.data.qrDataUrl && (
                <a
                  className="btn-secondary text-xs"
                  href={q.data.qrDataUrl}
                  download={`${q.data.reference}.png`}
                >
                  <Download className="h-3.5 w-3.5" />
                  Tải QR
                </a>
              )}
            </div>
          )}
          {copied && (
            <p role="status" className="text-xs text-emerald-600">
              Đã sao chép {copied}
            </p>
          )}
          {copyError && (
            <p role="alert" className="text-xs text-rose-600">
              {copyError}
            </p>
          )}
          {customer && q.data.status === 'PENDING' && (
            <div className="space-y-3 rounded-lg border border-brand/20 bg-brand/10 p-3">
              <p role="status" className="text-xs leading-6">
                Đang chờ quầy xác nhận chuyển khoản. Sau khi quầy duyệt, số dư ví sẽ tự cập nhật.
              </p>
              <button
                type="button"
                className="btn-secondary w-full text-xs"
                disabled={q.isFetching}
                onClick={() => void q.refetch()}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${q.isFetching ? 'animate-spin' : ''}`} />
                Kiểm tra trạng thái
              </button>
            </div>
          )}
          {q.data.canPay && !customer && can('payments.confirm') && (
            <div className="space-y-3 border-t border-[var(--line)] pt-3">
              <p className="rounded-lg bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
                Nhân viên kiểm tra tiền vào tài khoản ngân hàng rồi xác nhận. Quét QR hoặc ảnh biên lai chưa
                làm thay đổi số dư.
              </p>
              <label className="label" htmlFor="bank-reference">
                Mã giao dịch trên ngân hàng
              </label>
              <input
                id="bank-reference"
                className="input"
                value={bankReference}
                onChange={(e) => setBankReference(e.target.value)}
                maxLength={100}
                placeholder="Ví dụ: FT2632700123456"
                disabled={busy}
              />
              <label className="flex items-start gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={received}
                  disabled={busy}
                  onChange={(e) => setReceived(e.target.checked)}
                />
                Đã kiểm tra ngân hàng và nhận đủ {formatVnd(q.data.amountVnd)}
              </label>
              {confirm.isError && (
                <p role="alert" className="field-error">
                  {message(confirm.error)}
                </p>
              )}
              {cancel.isError && (
                <p role="alert" className="field-error">
                  {message(cancel.error)}
                </p>
              )}
              {cancelCheck ? (
                <div className="space-y-2 rounded-lg border border-rose-200 p-3 text-xs">
                  <p>
                    Chỉ hủy khi khách chưa chuyển tiền. Việc hủy trong hệ thống không ngăn ngân hàng nhận
                    chuyển khoản.
                  </p>
                  <div className="flex gap-2">
                    <button className="btn-secondary" disabled={busy} onClick={() => setCancelCheck(false)}>
                      Quay lại
                    </button>
                    <button className="btn-primary" disabled={busy} onClick={() => cancel.mutate()}>
                      Xác nhận hủy QR
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex justify-between gap-2">
                  <button className="btn-secondary" disabled={busy} onClick={() => setCancelCheck(true)}>
                    Hủy yêu cầu QR
                  </button>
                  <button
                    className="btn-primary"
                    disabled={
                      busy || !received || !/^[A-Za-z0-9][A-Za-z0-9 ._:/-]{2,99}$/.test(bankReference.trim())
                    }
                    onClick={() => confirm.mutate()}
                  >
                    {confirm.isPending ? 'Đang xác nhận…' : 'Xác nhận nhận tiền'}
                  </button>
                </div>
              )}
            </div>
          )}
          <p className="text-xs text-slate-500">
            {customer
              ? 'Có thể đóng cửa sổ rồi bấm Nạp tiền để mở lại yêu cầu trong danh sách gần đây. Đóng cửa sổ không hủy yêu cầu.'
              : 'Có thể đóng cửa sổ và mở lại giao dịch tại mục Thanh toán QR.'}
          </p>
        </div>
      )}
    </Dialog>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-slate-500">{label}</dt>
      <dd className="break-all text-right font-semibold">{value}</dd>
    </div>
  );
}

/** Opening from an explicit user action creates/reuses a single QR for this invoice. */
export function PaymentQrDialog({ paymentId, onClose }: { paymentId: string; onClose: () => void }) {
  const [key] = useState(newIdempotencyKey);
  const started = useRef(false);
  const create = useMutation({
    mutationFn: () =>
      apiFetch<QrTransfer>(`/qr-payments/payments/${paymentId}`, { method: 'POST', idempotencyKey: key }),
  });
  useEffect(() => {
    if (!started.current) {
      started.current = true;
      create.mutate();
    }
  }, [create]);
  if (create.data) return <QrTransferDialog id={create.data.id} onClose={onClose} />;
  return (
    <Dialog title="Tạo QR thanh toán hóa đơn" onClose={onClose}>
      {create.isError ? (
        <div className="space-y-3">
          <p role="alert" className="field-error">
            {message(create.error)}
          </p>
          <button className="btn-primary" onClick={() => create.mutate()}>
            Thử lại
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-3">
          <QrCode className="h-6 w-6" />
          <LoadingState />
        </div>
      )}
    </Dialog>
  );
}
