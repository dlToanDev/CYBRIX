import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Building2, QrCode, RefreshCw } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { DataTable } from '../../components/DataTable';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { formatLocal, formatVnd } from '../../lib/format';
import { QrTransferDialog } from './QrTransferDialog';
import type { BankQrSettings, QrTransfer } from './types';

const STATUS: Record<string, string> = {
  PENDING: 'Chờ xác nhận',
  CONFIRMED: 'Đã nhận tiền',
  CANCELLED: 'Đã hủy',
};

export function QrPaymentsPage() {
  const { can } = useAuth();
  const [status, setStatus] = useState('PENDING');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const [settingsSaved, setSettingsSaved] = useState(false);
  const config = useQuery({
    queryKey: ['qr-settings'],
    queryFn: () => apiFetch<BankQrSettings>('/qr-payments/settings'),
  });
  const list = useQuery({
    queryKey: ['qr-transfers', status, page],
    queryFn: () =>
      apiFetch<{ items: QrTransfer[]; total: number }>(`/qr-payments?status=${status}&page=${page}&limit=15`),
    refetchInterval: 15_000,
  });
  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h1 className="workspace-heading">Thanh toán QR</h1>
          <p className="mt-1 text-xs text-slate-500">
            Nạp ví và thu tiền phiên chơi bằng chuyển khoản ngân hàng
          </p>
        </div>
        <QrCode className="h-7 w-7 text-brand" />
      </div>
      {config.isPending ? (
        <LoadingState />
      ) : config.isError ? (
        <ErrorState error={config.error} onRetry={() => void config.refetch()} />
      ) : can('payments.settings.manage') ? (
        <BankSettings
          key={config.data.version}
          settings={config.data}
          onSaved={() => setSettingsSaved(true)}
        />
      ) : (
        <div className="workspace-panel p-4 text-sm">
          <p className="font-semibold">
            {config.data.enabled
              ? `Tài khoản nhận: ${config.data.bankName} · ${config.data.accountNumber}`
              : 'QR chưa được bật'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {config.data.enabled
              ? `${config.data.accountName} · Kiểm tra tiền vào ngân hàng trước khi xác nhận.`
              : 'Nhờ Admin cấu hình tài khoản nhận tiền trên trang này.'}
          </p>
        </div>
      )}
      {settingsSaved && (
        <p role="status" className="text-sm text-emerald-600">
          Đã lưu cấu hình QR
        </p>
      )}
      <div className="workspace-panel space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold">Giao dịch chuyển khoản</h2>
            <p className="mt-1 text-xs text-slate-500">
              Nhận yêu cầu nạp ví do khách tạo tại máy hoặc do quầy tạo ở mục Khách hàng. QR hóa đơn được tạo tại Phiên chơi.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              className="input !w-auto"
              aria-label="Lọc trạng thái QR"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              {Object.entries(STATUS).map(([v, label]) => (
                <option key={v} value={v}>
                  {label}
                </option>
              ))}
            </select>
            <button
              className="btn-secondary"
              aria-label="Làm mới giao dịch QR"
              onClick={() => void list.refetch()}
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
        </div>
        {list.isPending ? (
          <LoadingState />
        ) : list.isError ? (
          <ErrorState error={list.error} onRetry={() => void list.refetch()} />
        ) : (
          <>
            {list.data.items.length === 0 ? (
              <EmptyState message="Không có giao dịch QR ở trạng thái này" />
            ) : (
              <DataTable
                caption="Giao dịch QR"
                rows={list.data.items}
                rowKey={(t) => t.id}
                columns={[
                  {
                    header: 'Nội dung',
                    cell: (t) => <span className="font-mono text-xs">{t.reference}</span>,
                  },
                  {
                    header: 'Khách / máy',
                    cell: (t) => (
                      <div>
                        {t.customerName ?? 'Khách vãng lai'}
                        {t.stationCode && <p className="text-xs text-slate-500">{t.stationCode}</p>}
                      </div>
                    ),
                  },
                  { header: 'Loại', cell: (t) => (t.kind === 'TOP_UP' ? 'Nạp ví' : 'Tiền phiên') },
                  {
                    header: 'Số tiền',
                    cell: (t) => <strong className="whitespace-nowrap">{formatVnd(t.amountVnd)}</strong>,
                  },
                  { header: 'Trạng thái', cell: (t) => STATUS[t.status] },
                  {
                    header: 'Tạo lúc',
                    cell: (t) => <span className="text-xs">{formatLocal(t.createdAt)}</span>,
                  },
                  {
                    header: 'Thao tác',
                    cell: (t) => (
                      <button className="btn-secondary" onClick={() => setSelected(t.id)}>
                        Xem giao dịch
                      </button>
                    ),
                  },
                ]}
              />
            )}
            <div className="flex items-center justify-between gap-3 text-xs text-slate-500">
              <span>
                {list.data.total} giao dịch · Trang {page}
              </span>
              <div className="flex gap-2">
                <button className="btn-secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>
                  Trước
                </button>
                <button
                  className="btn-secondary"
                  disabled={page * 15 >= list.data.total}
                  onClick={() => setPage(page + 1)}
                >
                  Sau
                </button>
              </div>
            </div>
          </>
        )}
      </div>
      {selected && <QrTransferDialog key={selected} id={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}

function BankSettings({ settings, onSaved }: { settings: BankQrSettings; onSaved: () => void }) {
  const qc = useQueryClient();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [bankBin, setBankBin] = useState(settings.bankBin);
  const [accountNumber, setAccountNumber] = useState(settings.accountNumber);
  const [accountName, setAccountName] = useState(settings.accountName);
  const banks = useQuery({
    queryKey: ['qr-banks'],
    queryFn: () => apiFetch<{ bin: string; shortName: string; name: string }[]>('/qr-payments/banks'),
  });
  const save = useMutation({
    mutationFn: () =>
      apiFetch<BankQrSettings>('/qr-payments/settings', {
        method: 'PUT',
        json: {
          enabled,
          bankBin,
          accountNumber: accountNumber.trim(),
          accountName: accountName.trim(),
          version: settings.version,
        },
      }),
    onSuccess: (data) => {
      qc.setQueryData(['qr-settings'], data);
      onSaved();
    },
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    save.mutate();
  }
  return (
    <form onSubmit={submit} className="workspace-panel space-y-4 p-5">
      <div className="flex items-start gap-3">
        <Building2 className="mt-0.5 h-5 w-5 text-brand" />
        <div>
          <h2 className="font-semibold">Tài khoản nhận tiền</h2>
          <p className="mt-1 text-xs text-slate-500">
            Chỉ Admin được thay đổi. Kiểm tra đúng ngân hàng, số tài khoản và chủ tài khoản trước khi bật.
          </p>
        </div>
      </div>
      <fieldset disabled={save.isPending} className="grid gap-4 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="qr-bank">
            Ngân hàng
          </label>
          <select
            className="input"
            id="qr-bank"
            value={bankBin}
            onChange={(e) => setBankBin(e.target.value)}
            required
          >
            <option value="">Chọn ngân hàng</option>
            {banks.data?.map((b) => (
              <option value={b.bin} key={b.bin}>
                {b.shortName} · {b.bin}
              </option>
            ))}
          </select>
          {banks.isError && (
            <button type="button" className="field-error" onClick={() => void banks.refetch()}>
              Tải lại danh sách ngân hàng
            </button>
          )}
        </div>
        <div>
          <label className="label" htmlFor="qr-account">
            Số tài khoản
          </label>
          <input
            className="input font-mono"
            id="qr-account"
            autoComplete="off"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            required
            minLength={4}
            maxLength={19}
            pattern="[A-Za-z0-9]{4,19}"
          />
        </div>
        <div>
          <label className="label" htmlFor="qr-owner">
            Tên chủ tài khoản
          </label>
          <input
            className="input"
            id="qr-owner"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            required
            minLength={5}
            maxLength={50}
            placeholder="NGUYEN VAN A"
          />
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={enabled}
            disabled={save.isPending}
            onChange={(e) => setEnabled(e.target.checked)}
          />
          Bật nhận thanh toán QR
        </label>
        <button className="btn-primary" disabled={save.isPending || !banks.data}>
          {save.isPending ? 'Đang lưu…' : 'Lưu cấu hình QR'}
        </button>
      </div>
      <p className="text-xs text-slate-500">
        Xác nhận tiền tại quầy. QR đang chờ giữ thông tin tài khoản lúc tạo, kể cả sau khi thay đổi cấu hình.
      </p>
      {save.isError && (
        <p role="alert" className="field-error">
          {save.error instanceof ApiError ? save.error.message : 'Không lưu được cấu hình'}
        </p>
      )}
    </form>
  );
}
