import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Clock3, Plus, QrCode, Wallet } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { ApiError, apiFetch, newIdempotencyKey } from '../../api/client';
import type { Page } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { Dialog } from '../../components/Dialog';
import { ErrorState, LoadingState } from '../../components/States';
import { formatLocal, formatVnd } from '../../lib/format';
import { parseVnd, TOP_UP_AMOUNT_ERROR } from '../../lib/money';
import { QrTransferDialog } from './QrTransferDialog';
import type { QrTransfer } from './types';

const QUICK_AMOUNTS = [20_000, 50_000, 100_000, 200_000, 500_000];
const STATUS_LABEL = { PENDING: 'Chờ xác nhận', CONFIRMED: 'Đã nạp vào ví', CANCELLED: 'Đã hủy' };

export function CustomerTopUpButton({
  className = 'btn-primary',
  disabled = false,
}: {
  className?: string;
  disabled?: boolean;
}) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  if (user?.role !== 'CUSTOMER') return null;
  return (
    <>
      <button type="button" className={className} disabled={disabled} onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" />
        Nạp tiền
      </button>
      {open &&
        createPortal(<CustomerTopUpDialog key={user.id} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

export function CustomerTopUpDialog({ onClose }: { onClose: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [amount, setAmount] = useState('50.000');
  const [amountError, setAmountError] = useState('');
  const [uncertain, setUncertain] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const request = useRef<{ amountVnd: number; key: string } | null>(null);
  const history = useQuery({
    queryKey: ['my-top-ups', user?.id, page],
    queryFn: () => apiFetch<Page<QrTransfer>>(`/me/top-ups?page=${page}&limit=5`),
    enabled: user?.role === 'CUSTOMER' && !selected,
    refetchInterval: 5000,
  });
  const create = useMutation({
    mutationFn: (snapshot: { amountVnd: number; key: string }) =>
      apiFetch<QrTransfer>('/me/top-ups', {
        method: 'POST',
        idempotencyKey: snapshot.key,
        json: { amountVnd: snapshot.amountVnd },
      }),
    onSuccess: (transfer) => {
      qc.setQueryData(['qr-transfer', transfer.id, user?.id], transfer);
      void qc.invalidateQueries({ queryKey: ['my-top-ups', user?.id] });
      setSelected(transfer.id);
    },
    onError: (error) => {
      const unknown = !(error instanceof ApiError) || error.status === 0 || error.status >= 500;
      setUncertain(unknown);
      if (!unknown) request.current = null;
    },
  });
  const locked = create.isPending || uncertain;
  function submit(event: FormEvent) {
    event.preventDefault();
    if (create.isPending) return;
    const amountVnd = parseVnd(amount);
    if (amountVnd === null) {
      setAmountError(TOP_UP_AMOUNT_ERROR);
      return;
    }
    setAmountError('');
    request.current ??= { amountVnd, key: newIdempotencyKey() };
    create.mutate(request.current);
  }
  if (selected) return <QrTransferDialog id={selected} onClose={onClose} />;
  return (
    <Dialog title="Nạp tiền vào ví" onClose={onClose}>
      <div className="mb-5 flex items-start gap-3 rounded-xl border border-brand/20 bg-brand/10 p-4">
        <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
        <p className="text-xs leading-6">
          Chọn số tiền, quét QR bằng ứng dụng ngân hàng. Tiền được cộng vào ví của bạn khi quầy xác nhận đã
          nhận chuyển khoản.
        </p>
      </div>
      <form onSubmit={submit} noValidate className="space-y-4">
        <label className="label" htmlFor="self-topup-amount">
          Số tiền muốn nạp (VND)
        </label>
        <input
          id="self-topup-amount"
          className="input font-mono text-lg"
          inputMode="numeric"
          autoComplete="off"
          value={amount}
          disabled={locked}
          onChange={(event) => {
            setAmount(event.target.value);
            setAmountError('');
            create.reset();
          }}
          placeholder="Ví dụ: 50.000"
          aria-invalid={!!amountError}
          aria-describedby={amountError ? 'self-topup-amount-error' : undefined}
        />
        <div className="flex flex-wrap gap-2" aria-label="Chọn nhanh số tiền">
          {QUICK_AMOUNTS.map((value) => (
            <button
              key={value}
              type="button"
              disabled={locked}
              aria-pressed={parseVnd(amount) === value}
              className={`btn-secondary !min-h-9 !px-3 !text-xs ${parseVnd(amount) === value ? '!border-brand/50 !bg-brand/10 !text-brand' : ''}`}
              onClick={() => {
                setAmount(String(value));
                setAmountError('');
                create.reset();
              }}
            >
              {formatVnd(value)}
            </button>
          ))}
        </div>
        {amountError && (
          <p id="self-topup-amount-error" role="alert" className="field-error">
            {amountError}
          </p>
        )}
        {create.isError && (
          <p role="alert" className="field-error">
            {create.error instanceof ApiError
              ? create.error.message
              : 'Không tạo được yêu cầu nạp tiền, hãy thử lại'}
          </p>
        )}
        {uncertain && (
          <p className="text-xs leading-6 text-amber-700 dark:text-amber-300">
            Chưa xác định được kết quả. Bấm thử lại để lấy đúng yêu cầu vừa tạo, tránh tạo trùng.
          </p>
        )}
        <button className="btn-primary w-full" disabled={create.isPending}>
          <QrCode className="h-4 w-4" />
          {create.isPending ? 'Đang tạo QR…' : uncertain ? 'Thử tạo lại QR' : 'Tạo QR nạp tiền'}
        </button>
        <p className="workspace-muted text-xs leading-5">
          Từ 1.000 đến 10.000.000 ₫ mỗi lần. Số tiền này nạp vào ví tài khoản, dùng để thanh toán giờ chơi
          trên máy của bạn.
        </p>
      </form>
      <section className="mt-6 space-y-3 border-t border-[var(--line)] pt-4" aria-label="Yêu cầu nạp gần đây">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <Clock3 className="h-4 w-4 text-brand" />
          Yêu cầu nạp gần đây
        </h3>
        {history.isPending ? (
          <LoadingState />
        ) : history.isError ? (
          <ErrorState error={history.error} onRetry={() => void history.refetch()} />
        ) : !history.data.items.length ? (
          <p className="workspace-muted text-xs">Chưa có yêu cầu nạp tiền.</p>
        ) : (
          <>
            <ul className="space-y-2">
              {history.data.items.map((transfer) => (
                <li key={transfer.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(transfer.id)}
                    className="flex w-full items-center gap-3 rounded-lg border border-[var(--line)] bg-[var(--surface-muted)] p-3 text-left hover:border-brand/40"
                    aria-label={`Xem yêu cầu ${transfer.reference}`}
                  >
                    <span className="min-w-0 flex-1">
                      <strong className="text-sm">{formatVnd(transfer.amountVnd)}</strong>
                      <span className="workspace-muted mt-1 block text-xs">
                        {formatLocal(transfer.createdAt)}
                      </span>
                    </span>
                    <span
                      className={`text-xs ${transfer.status === 'CONFIRMED' ? 'text-success' : transfer.status === 'PENDING' ? 'text-brand' : 'workspace-muted'}`}
                    >
                      {STATUS_LABEL[transfer.status]}
                    </span>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-brand" />
                  </button>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="workspace-muted">Trang {page}</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  className="btn-secondary !min-h-8 text-xs"
                  disabled={page === 1}
                  onClick={() => setPage(page - 1)}
                >
                  Trước
                </button>
                <button
                  type="button"
                  className="btn-secondary !min-h-8 text-xs"
                  disabled={page * 5 >= history.data.total}
                  onClick={() => setPage(page + 1)}
                >
                  Sau
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </Dialog>
  );
}
