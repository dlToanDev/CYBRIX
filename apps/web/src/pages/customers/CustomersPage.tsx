import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type FormEvent, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { useCustomers } from '../../api/hooks';
import type { Customer } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { DataTable } from '../../components/DataTable';
import { DemoBadge } from '../../components/DemoBadge';
import { Dialog } from '../../components/Dialog';
import { MoneyText } from '../../components/MoneyText';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { TopUpDialog } from './TopUpDialog';

const LIMIT = 20;

export function CustomersPage() {
  const { can } = useAuth();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [topUp, setTopUp] = useState<Customer | null>(null);
  const [creating, setCreating] = useState(false);
  const list = useCustomers(q.trim(), page, LIMIT);
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / LIMIT)) : 1;

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <h1 className="text-xl font-semibold">Khách hàng</h1>
        {can('customers.manage') && (
          <button type="button" className="btn-primary" onClick={() => setCreating(true)}>
            Thêm khách
          </button>
        )}
      </div>
      <label htmlFor="customer-q" className="label">
        Tìm theo tên hoặc số điện thoại
      </label>
      <input
        id="customer-q"
        className="input mb-4 max-w-sm"
        maxLength={50}
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setPage(1);
        }}
      />
      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.items.length === 0 ? (
        <EmptyState message="Không tìm thấy khách hàng" />
      ) : (
        <>
          <DataTable
            caption="Danh sách khách hàng"
            rows={list.data.items}
            rowKey={(c) => c.id}
            columns={[
              {
                header: 'Tên',
                cell: (c) => (
                  <span className="flex items-center gap-2">
                    {c.displayName} {c.isSimulated && <DemoBadge />}
                  </span>
                ),
              },
              { header: 'Số điện thoại', cell: (c) => c.phone ?? '—' },
              { header: 'Số dư', cell: (c) => <MoneyText vnd={c.walletBalanceVnd} /> },
              {
                header: 'Thao tác',
                cell: (c) =>
                  can('wallet.topup') ? (
                    <button type="button" className="btn-secondary" onClick={() => setTopUp(c)}>
                      Nạp tiền
                    </button>
                  ) : null,
              },
            ]}
          />
          <div className="mt-3 flex items-center gap-3 text-sm">
            <button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Trước
            </button>
            <span>
              Trang {page}/{pages} · {list.data.total} khách
            </span>
            <button type="button" className="btn-secondary" disabled={page >= pages} onClick={() => setPage(page + 1)}>
              Sau
            </button>
          </div>
        </>
      )}
      {topUp && <TopUpDialog customer={topUp} onClose={() => setTopUp(null)} />}
      {creating && <CreateCustomerDialog onClose={() => setCreating(false)} />}
    </section>
  );
}

function CreateCustomerDialog({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [displayName, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const mut = useMutation({
    mutationFn: () => apiFetch<Customer>('/customers', { method: 'POST', json: { displayName: displayName.trim(), ...(phone.trim() ? { phone: phone.trim() } : {}) } }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['customers'] });
      onClose();
    },
    onError: (e) => setErr(e instanceof ApiError ? e.message : 'Tạo khách thất bại'),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!displayName.trim()) return setErr('Vui lòng nhập tên khách');
    if (phone.trim() && !/^\+?[0-9 ]{8,15}$/.test(phone.trim())) return setErr('Số điện thoại không hợp lệ');
    mut.mutate();
  }
  return (
    <Dialog title="Thêm khách hàng" onClose={onClose}>
      <form onSubmit={submit} noValidate className="space-y-3 text-sm">
        {err && (
          <p role="alert" className="rounded bg-rose-50 p-2 text-rose-700">
            {err}
          </p>
        )}
        <label htmlFor="c-name" className="label">
          Tên khách
        </label>
        <input id="c-name" className="input" maxLength={80} value={displayName} onChange={(e) => setName(e.target.value)} />
        <label htmlFor="c-phone" className="label">
          Số điện thoại (tùy chọn)
        </label>
        <input id="c-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} />
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>
            Hủy
          </button>
          <button type="submit" className="btn-primary" disabled={mut.isPending}>
            Tạo
          </button>
        </div>
      </form>
    </Dialog>
  );
}
