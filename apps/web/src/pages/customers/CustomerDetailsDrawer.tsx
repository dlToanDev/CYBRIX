import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Lock, RefreshCw, Unlock } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import type { Customer, CustomerAccountInfo, GamingSession, Page } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { DataTable } from '../../components/DataTable';
import { Drawer } from '../../components/Drawer';
import { ErrorState, LoadingState } from '../../components/States';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../components/Toast';
import { formatLocal, formatVnd } from '../../lib/format';
import { ResetCustomerPasswordDialog } from './ResetCustomerPasswordDialog';

interface Transaction {
  id: string;
  type: string;
  amountVnd: number;
  balanceAfterVnd: number;
  createdAt: string;
}
const TRANSACTION_LABEL: Record<string, string> = {
  TOP_UP: 'Nạp tiền',
  SESSION_CHARGE: 'Thanh toán giờ chơi',
  REFUND: 'Hoàn tiền',
  ADJUSTMENT: 'Điều chỉnh',
};
const SESSION_LABEL: Record<string, string> = {
  ACTIVE: 'Đang chơi',
  PAUSED: 'Tạm dừng',
  ENDED: 'Đã kết thúc',
  CANCELLED: 'Đã hủy',
};
const LIMIT = 5;

export function CustomerDetailsDrawer({ customer, onClose }: { customer: Customer; onClose: () => void }) {
  const { can } = useAuth();
  const qc = useQueryClient();
  const toast = useToast();
  const [transactionPage, setTransactionPage] = useState(1);
  const [sessionPage, setSessionPage] = useState(1);
  const [action, setAction] = useState<'reset' | 'lock' | 'unlock' | null>(null);
  const [lockError, setLockError] = useState('');
  const profile = useQuery({
    queryKey: ['customer-detail', customer.id],
    queryFn: () => apiFetch<Customer>(`/customers/${customer.id}`),
    refetchInterval: 30_000,
  });
  const accountQuery = useQuery({
    queryKey: ['customer-account', customer.id],
    queryFn: () => apiFetch<{ account: CustomerAccountInfo | null }>(`/customers/${customer.id}/account`),
    refetchInterval: 30_000,
  });
  const transactions = useQuery({
    queryKey: ['customer-transactions', customer.id, transactionPage],
    queryFn: () =>
      apiFetch<Page<Transaction>>(
        `/transactions?customerId=${customer.id}&limit=${LIMIT}&page=${transactionPage}`,
      ),
    enabled: can('transactions.read.any'),
  });
  const sessions = useQuery({
    queryKey: ['customer-sessions', customer.id, sessionPage],
    queryFn: () =>
      apiFetch<Page<GamingSession>>(
        `/gaming-sessions?customerId=${customer.id}&limit=${LIMIT}&page=${sessionPage}`,
      ),
    enabled: can('sessions.read'),
  });
  const data = profile.data ?? customer;
  const account = accountQuery.data?.account;
  const temporaryLock = !!account?.lockedUntil && new Date(account.lockedUntil) > new Date();
  const locked = account?.status === 'LOCKED' || temporaryLock;
  async function changed() {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ['customers'] }),
      qc.invalidateQueries({ queryKey: ['customer-detail', customer.id] }),
      qc.invalidateQueries({ queryKey: ['customer-account', customer.id] }),
    ]);
  }
  const lock = useMutation({
    mutationFn: (mode: 'lock' | 'unlock') =>
      apiFetch(`/customers/${customer.id}/account/${mode}`, { method: 'POST' }),
    onSuccess: async (_, mode) => {
      await changed();
      toast('success', mode === 'lock' ? 'Đã khóa tài khoản khách' : 'Đã mở khóa tài khoản khách');
      setAction(null);
    },
    onError: (e) => setLockError(e instanceof ApiError ? e.message : 'Không cập nhật được tài khoản'),
  });
  async function refresh() {
    await Promise.all([
      profile.refetch(),
      accountQuery.refetch(),
      ...(can('transactions.read.any') ? [transactions.refetch()] : []),
      ...(can('sessions.read') ? [sessions.refetch()] : []),
    ]);
  }
  return (
    <>
      <Drawer
        title="Chi tiết khách hàng"
        wide
        onClose={() => {
          if (!action && !lock.isPending) onClose();
        }}
      >
        <div className="space-y-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-xl font-semibold">{data.displayName}</h3>
              <p className="workspace-muted mt-1 font-mono text-xs">
                {data.account?.username ?? 'Chưa cấp tài khoản đăng nhập'}
              </p>
            </div>
            <button
              type="button"
              aria-label="Làm mới thông tin khách"
              title="Làm mới thông tin khách"
              className="btn-secondary !px-3"
              onClick={() => void refresh()}
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
          {profile.isError && <ErrorState error={profile.error} onRetry={() => void profile.refetch()} />}
          <div className="grid grid-cols-2 gap-3">
            <div className="workspace-panel p-4">
              <p className="workspace-muted text-xs">Số dư ví</p>
              <p className="mt-2 text-2xl font-semibold tabular-nums">{formatVnd(data.walletBalanceVnd)}</p>
            </div>
            <div className="workspace-panel space-y-2 p-4 text-xs">
              <p>
                <span className="workspace-muted">Điện thoại: </span>
                {data.phone ?? 'Chưa bổ sung'}
              </p>
              <p>
                <span className="workspace-muted">CCCD: </span>
                <span className="font-mono">{data.citizenIdMasked ?? 'Chưa bổ sung'}</span>
              </p>
              <p>
                <span className="workspace-muted">Tạo hồ sơ: </span>
                {formatLocal(data.createdAt)}
              </p>
            </div>
          </div>
          <section className="workspace-panel p-4">
            <h3 className="mb-4 text-sm font-semibold">Tài khoản đăng nhập</h3>
            {accountQuery.isPending ? (
              <LoadingState />
            ) : accountQuery.isError ? (
              <ErrorState error={accountQuery.error} onRetry={() => void accountQuery.refetch()} />
            ) : !account ? (
              <p className="workspace-muted text-sm">
                Khách chưa có tài khoản. Có thể cấp tại danh sách Khách hàng sau khi bổ sung CCCD.
              </p>
            ) : (
              <>
                <dl className="grid grid-cols-2 gap-x-6 gap-y-4 text-xs">
                  <Field label="Tên đăng nhập">
                    <span className="font-mono font-semibold">{account.username}</span>
                  </Field>
                  <Field label="Trạng thái">
                    <StatusBadge
                      status={locked ? 'LOCKED' : 'ACTIVE'}
                      label={temporaryLock && account.status !== 'LOCKED' ? 'Tạm khóa đăng nhập' : undefined}
                    />
                  </Field>
                  <Field label="Đăng nhập gần nhất">{formatLocal(account.lastLoginAt)}</Field>
                  <Field label="Phiên đăng nhập còn hạn">{account.activeLoginSessions}</Field>
                  <Field label="Đổi mật khẩu gần nhất">{formatLocal(account.passwordChangedAt)}</Field>
                  <Field label="Số lần đăng nhập sai liên tiếp">{account.failedLoginCount}</Field>
                  {temporaryLock && <Field label="Tạm khóa đến">{formatLocal(account.lockedUntil)}</Field>}
                </dl>
                {can('customers.manage') && (
                  <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--line)] pt-4">
                    <button
                      type="button"
                      className="btn-secondary !text-xs"
                      onClick={() => setAction('reset')}
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      Đặt lại mật khẩu
                    </button>
                    <button
                      type="button"
                      className="btn-secondary !text-xs"
                      onClick={() => {
                        setLockError('');
                        setAction(locked ? 'unlock' : 'lock');
                      }}
                    >
                      {locked ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                      {locked ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
          {can('transactions.read.any') && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">Lịch sử giao dịch ví</h3>
              {transactions.isPending ? (
                <LoadingState />
              ) : transactions.isError ? (
                <ErrorState error={transactions.error} onRetry={() => void transactions.refetch()} />
              ) : (
                <>
                  {transactions.data.items.length ? (
                    <DataTable
                      caption="Giao dịch của khách"
                      rows={transactions.data.items}
                      rowKey={(t) => t.id}
                      columns={[
                        { header: 'Thời gian', cell: (t) => formatLocal(t.createdAt) },
                        { header: 'Nội dung', cell: (t) => TRANSACTION_LABEL[t.type] ?? t.type },
                        {
                          header: 'Số tiền',
                          cell: (t) => (
                            <span className="whitespace-nowrap font-mono">
                              {t.amountVnd > 0 ? '+' : ''}
                              {formatVnd(t.amountVnd)}
                            </span>
                          ),
                        },
                        {
                          header: 'Số dư sau',
                          cell: (t) => (
                            <span className="whitespace-nowrap font-mono">
                              {formatVnd(t.balanceAfterVnd)}
                            </span>
                          ),
                        },
                      ]}
                    />
                  ) : (
                    <p className="workspace-muted text-xs">Khách chưa có giao dịch ví.</p>
                  )}
                  <Pager
                    label="giao dịch"
                    page={transactionPage}
                    total={transactions.data.total}
                    onChange={setTransactionPage}
                  />
                </>
              )}
            </section>
          )}
          {can('sessions.read') && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold">Lịch sử phiên chơi</h3>
              {sessions.isPending ? (
                <LoadingState />
              ) : sessions.isError ? (
                <ErrorState error={sessions.error} onRetry={() => void sessions.refetch()} />
              ) : (
                <>
                  {sessions.data.items.length ? (
                    <DataTable
                      caption="Phiên chơi của khách"
                      rows={sessions.data.items}
                      rowKey={(s) => s.id}
                      columns={[
                        { header: 'Máy', cell: (s) => <span className="font-mono">{s.station.code}</span> },
                        { header: 'Bắt đầu', cell: (s) => formatLocal(s.startedAt) },
                        {
                          header: 'Trạng thái',
                          cell: (s) => <StatusBadge status={s.status} label={SESSION_LABEL[s.status]} />,
                        },
                        {
                          header: 'Tiền giờ',
                          cell: (s) =>
                            s.totalAmountVnd === null ? (
                              'Đang tính'
                            ) : (
                              <span className="whitespace-nowrap">{formatVnd(s.totalAmountVnd)}</span>
                            ),
                        },
                      ]}
                    />
                  ) : (
                    <p className="workspace-muted text-xs">Khách chưa có phiên chơi.</p>
                  )}
                  <Pager
                    label="phiên chơi"
                    page={sessionPage}
                    total={sessions.data.total}
                    onChange={setSessionPage}
                  />
                </>
              )}
            </section>
          )}
        </div>
      </Drawer>
      {action === 'reset' && account && (
        <ResetCustomerPasswordDialog
          customer={data}
          username={account.username}
          onChanged={() => void changed()}
          onClose={() => setAction(null)}
        />
      )}
      {(action === 'lock' || action === 'unlock') && account && (
        <ConfirmDialog
          title={action === 'lock' ? 'Khóa tài khoản khách' : 'Mở khóa tài khoản khách'}
          danger={action === 'lock'}
          busy={lock.isPending}
          confirmLabel={action === 'lock' ? 'Xác nhận khóa' : 'Xác nhận mở khóa'}
          message={
            <>
              <p>
                {action === 'lock' ? 'Khóa quyền đăng nhập CyberGuard của' : 'Mở khóa đăng nhập cho'}{' '}
                <strong>{account.username}</strong> · {data.displayName}?
              </p>
              {action === 'lock' && (
                <p className="mt-2">Các phiên đăng nhập hiện tại của khách sẽ bị đăng xuất.</p>
              )}
              {lockError && (
                <p role="alert" className="mt-2 text-rose-600">
                  {lockError}
                </p>
              )}
            </>
          }
          onCancel={() => {
            if (!lock.isPending) setAction(null);
          }}
          onConfirm={() => {
            if (action === 'lock' || action === 'unlock') lock.mutate(action);
          }}
        />
      )}
    </>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="workspace-muted mb-1.5">{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
function Pager({
  label,
  page,
  total,
  onChange,
}: {
  label: string;
  page: number;
  total: number;
  onChange: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / LIMIT));
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="workspace-muted">
        {total} {label} · Trang {page}/{pages}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          aria-label={`Trang ${label} trước`}
          className="btn-secondary !min-h-8 !py-1 !text-xs"
          disabled={page <= 1}
          onClick={() => onChange(page - 1)}
        >
          Trước
        </button>
        <button
          type="button"
          aria-label={`Trang ${label} sau`}
          className="btn-secondary !min-h-8 !py-1 !text-xs"
          disabled={page >= pages}
          onClick={() => onChange(page + 1)}
        >
          Sau
        </button>
      </div>
    </div>
  );
}
