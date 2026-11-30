import { ChevronLeft, ChevronRight, CreditCard, Phone, Search, User, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { useCustomers } from '../../api/hooks';
import type { Customer } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { DataTable } from '../../components/DataTable';
import { DemoBadge } from '../../components/DemoBadge';
import { MoneyText } from '../../components/MoneyText';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { TopUpDialog } from './TopUpDialog';
import { CreateCustomerDialog, GrantAccountDialog } from './CustomerDialogs';
import { CustomerIdentityDialog } from './CustomerIdentityDialog';
import { CustomerDetailsDrawer } from './CustomerDetailsDrawer';

const LIMIT = 20;

export function CustomersPage() {
  const { can } = useAuth();
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [topUp, setTopUp] = useState<Customer | null>(null);
  const [creating, setCreating] = useState(false);
  const [granting, setGranting] = useState<Customer | null>(null);
  const [identity, setIdentity] = useState<Customer | null>(null);
  const [detail, setDetail] = useState<Customer | null>(null);
  const list = useCustomers(q.trim(), page, LIMIT);
  const pages = list.data ? Math.max(1, Math.ceil(list.data.total / LIMIT)) : 1;

  return (
    <section className="space-y-5">
      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="workspace-heading">Khách hàng</h1>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
            Tạo hồ sơ, cấp tài khoản chơi và nạp tiền cho khách hàng
          </p>
        </div>

        {can('customers.manage') && (
          <button type="button" className="btn-primary !text-xs !py-1.5" onClick={() => setCreating(true)}>
            <UserPlus className="h-3.5 w-3.5" />
            <span>Thêm khách</span>
          </button>
        )}
      </div>

      {/* Search Input Bar */}
      <div className="max-w-xs">
        <label htmlFor="customer-q" className="label">
          Tìm theo tên hoặc số điện thoại
        </label>
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 dark:text-zinc-500">
            <Search className="h-3.5 w-3.5" />
          </div>
          <input
            id="customer-q"
            className="input !pl-8 !py-1.5 !text-xs"
            placeholder="Tên, SĐT hoặc tên đăng nhập..."
            maxLength={50}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {/* Main Table */}
      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : list.data.items.length === 0 ? (
        <EmptyState message="Không tìm thấy khách hàng" />
      ) : (
        <div className="space-y-3.5">
          <DataTable
            caption="Danh sách khách hàng"
            rows={list.data.items}
            rowKey={(c) => c.id}
            columns={[
              {
                header: 'Tên',
                cell: (c) => (
                  <span className="flex items-center gap-2 font-medium text-slate-900 dark:text-zinc-100">
                    <div className="flex h-6 w-6 items-center justify-center rounded-md bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400">
                      <User className="h-3 w-3" />
                    </div>
                    <span>{c.displayName}</span>
                    {c.isSimulated && <DemoBadge />}
                  </span>
                ),
              },
              {
                header: 'Số điện thoại',
                cell: (c) => (
                  <span className="flex items-center gap-1 font-mono text-xs text-slate-500 dark:text-zinc-400">
                    {c.phone ? (
                      <>
                        <Phone className="h-2.5 w-2.5 text-slate-400" />
                        {c.phone}
                      </>
                    ) : (
                      '—'
                    )}
                  </span>
                ),
              },
              {
                header: 'CCCD',
                cell: (c) => (
                  <span className="workspace-muted font-mono text-xs">
                    {c.citizenIdMasked ?? 'Chưa bổ sung'}
                  </span>
                ),
              },
              {
                header: 'Tài khoản chơi',
                cell: (c) =>
                  c.account ? (
                    <span className="space-y-1">
                      <span className="block font-mono text-xs font-medium">{c.account.username}</span>
                      <span
                        className={`block text-xs ${c.account.status === 'LOCKED' ? 'text-rose-600' : 'workspace-muted'}`}
                      >
                        {c.account.status === 'LOCKED' ? 'Đã khóa' : 'Đã cấp cho khách'}
                      </span>
                    </span>
                  ) : (
                    <span className="workspace-muted text-xs">
                      {c.hasPortalAccount ? 'Đã có tài khoản' : 'Chưa cấp tài khoản'}
                    </span>
                  ),
              },
              {
                header: 'Số dư',
                cell: (c) => (
                  <span className="font-mono text-xs font-semibold text-brand">
                    <MoneyText vnd={c.walletBalanceVnd} />
                  </span>
                ),
              },
              {
                header: 'Thao tác',
                cell: (c) => (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className="btn-secondary !py-1 !px-2.5 !text-xs" onClick={() => setDetail(c)}>Chi tiết</button>
                    {can('customers.manage') && (
                      <button
                        type="button"
                        className="btn-secondary !py-1 !px-2.5 !text-xs"
                        onClick={() => setIdentity(c)}
                      >
                        Cập nhật CCCD
                      </button>
                    )}
                    {can('customers.manage') && !c.hasPortalAccount && (
                      <button
                        type="button"
                        className="btn-secondary !py-1 !px-2.5 !text-xs"
                        onClick={() => setGranting(c)}
                      >
                        <UserPlus className="h-3 w-3" />
                        Cấp tài khoản
                      </button>
                    )}
                    {can('wallet.topup') ? (
                      <button
                        type="button"
                        className="btn-secondary !py-1 !px-2.5 !text-xs font-medium"
                        onClick={() => setTopUp(c)}
                      >
                        <CreditCard className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                        <span>Nạp tiền</span>
                      </button>
                    ) : null}
                  </div>
                ),
              },
            ]}
          />

          {/* Pagination Controls */}
          <div className="flex items-center justify-between rounded-lg border border-slate-200/80 bg-white px-3 py-2 text-xs dark:border-white/[0.07] dark:bg-[var(--surface)]">
            <span className="text-slate-400 dark:text-zinc-500">
              Trang {page}/{pages} · {list.data.total} khách
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                className="btn-secondary !py-0.5 !px-2 text-xs"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                <ChevronLeft className="h-3 w-3" />
                <span>Trước</span>
              </button>
              <button
                type="button"
                className="btn-secondary !py-0.5 !px-2 text-xs"
                disabled={page >= pages}
                onClick={() => setPage(page + 1)}
              >
                <span>Sau</span>
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        </div>
      )}

      {topUp && <TopUpDialog customer={topUp} onClose={() => setTopUp(null)} />}
      {creating && <CreateCustomerDialog onClose={() => setCreating(false)} />}
      {granting && <GrantAccountDialog customer={granting} onClose={() => setGranting(null)} />}
      {identity && <CustomerIdentityDialog customer={identity} onClose={() => setIdentity(null)} />}
      {detail && <CustomerDetailsDrawer customer={detail} onClose={() => setDetail(null)} />}
    </section>
  );
}
