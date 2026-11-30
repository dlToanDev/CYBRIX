import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight, Clock3, KeyRound, MessageCircle, UserRound, Wallet } from 'lucide-react';
import { Link } from 'react-router-dom';
import { apiFetch } from '../../api/client';
import type { GamingSession, Page } from '../../api/types';
import { useAuth } from '../../auth/AuthProvider';
import { DataTable } from '../../components/DataTable';
import { ErrorState, LoadingState } from '../../components/States';
import { StatusBadge } from '../../components/StatusBadge';
import { formatLocal, formatVnd } from '../../lib/format';
import { RoomPhoto } from '../../components/Brand';
import { ClubGallery } from '../../components/ClubMedia';
import { CustomerTopUpButton } from '../payments/CustomerTopUpDialog';

interface MyAccount {
  user: { id: string; username: string; role: string };
  customer: { id: string; displayName: string; phone: string | null } | null;
  walletBalanceVnd: number | null;
}
interface Transaction {
  id: string;
  type: string;
  amountVnd: number;
  createdAt: string;
}
const TRANSACTION_LABEL: Record<string, string> = {
  TOP_UP: 'Nạp tiền',
  SESSION_CHARGE: 'Thanh toán giờ chơi',
  REFUND: 'Hoàn tiền',
  ADJUSTMENT: 'Điều chỉnh số dư',
};
const SESSION_LABEL: Record<string, string> = {
  ACTIVE: 'Đang chơi',
  PAUSED: 'Tạm dừng',
  ENDED: 'Đã kết thúc',
  CANCELLED: 'Đã hủy',
};

export function CustomerHome() {
  const { user } = useAuth();
  const me = useQuery({
    queryKey: ['my-account', user?.id],
    queryFn: () => apiFetch<MyAccount>('/me'),
    refetchInterval: 30_000,
  });
  const transactions = useQuery({
    queryKey: ['my-transactions', user?.id],
    queryFn: () => apiFetch<Page<Transaction>>('/me/transactions?limit=5'),
    refetchInterval: 30_000,
  });
  const sessions = useQuery({
    queryKey: ['my-sessions', user?.id],
    queryFn: () => apiFetch<Page<GamingSession>>('/me/sessions?limit=5'),
    refetchInterval: 30_000,
  });
  if (me.isPending) return <LoadingState />;
  if (me.isError) return <ErrorState error={me.error} onRetry={() => void me.refetch()} />;
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="workspace-eyebrow mb-2">CYBRIX · Hội viên</p>
          <h1 className="workspace-heading">Tài khoản của tôi</h1>
          <p className="workspace-muted mt-2 text-sm">
            Xin chào {me.data.customer?.displayName ?? me.data.user.username}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/account" className="btn-secondary">
            <KeyRound className="h-4 w-4" />
            Đổi mật khẩu
          </Link>
          <Link to="/orders" className="btn-secondary">
            Đơn gọi món của tôi
          </Link>
        </div>
      </div>
      <div className="brand-hero relative isolate min-h-[340px] overflow-hidden rounded-2xl bg-[#071426] p-6 text-white sm:p-10">
        <div className="absolute inset-0 -z-20 sm:left-[28%]">
          <RoomPhoto
            room="lounge"
            eager
            decorative
            sizes="(min-width: 1024px) 60vw, 100vw"
            className="object-[center_48%] saturate-[0.8]"
          />
        </div>
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0a1525] via-[#0a1525]/85 to-[#0a1525]/10" />
        <p className="mb-3 text-xs font-semibold tracking-[0.2em] text-sky-200">PLAY · CONNECT · WIN</p>
        <h2 className="text-4xl font-semibold leading-tight tracking-[-0.035em] sm:text-5xl">
          Sẵn sàng cho
          <br />
          trận tiếp theo?
        </h2>
        <p className="mt-4 max-w-[360px] text-base leading-7 text-slate-200">
          Giờ chơi, món ngon và hỗ trợ từ quầy. Mọi thứ ở ngay đây.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-4">
          <Link to="/client" className="brand-hero-button gap-3">
            Mở máy khách
            <ArrowUpRight className="h-4 w-4" />
          </Link>
          <Link to="/chat" className="flex min-h-12 items-center gap-2 text-base font-medium text-white">
            <MessageCircle className="h-4 w-4" />
            Nhắn với quầy
          </Link>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="workspace-kpi">
          <div className="mb-4 flex items-center justify-between">
            <span className="workspace-muted text-xs">Số dư ví</span>
            <Wallet className="h-5 w-5 text-brand" />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="workspace-kpi-value">
              {me.data.walletBalanceVnd === null ? 'Chưa có ví' : formatVnd(me.data.walletBalanceVnd)}
            </p>
            <CustomerTopUpButton disabled={me.data.walletBalanceVnd === null} />
          </div>
          <p className="workspace-muted mt-3 text-xs">
            {me.data.walletBalanceVnd === null
              ? 'Liên hệ nhân viên quầy để mở ví.'
              : 'Nạp vào ví bằng chuyển khoản QR ngay trên máy.'}
          </p>
        </div>
        <div className="workspace-kpi">
          <div className="mb-4 flex items-center justify-between">
            <span className="workspace-muted text-xs">Tài khoản chơi</span>
            <UserRound className="h-5 w-5 text-slate-400" />
          </div>
          <p className="text-xl font-semibold">{me.data.user.username}</p>
          <p className="workspace-muted mt-3 text-xs">Tài khoản do quầy cấp, gắn với hồ sơ và ví của bạn.</p>
        </div>
      </div>
      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Clock3 className="h-4 w-4 text-slate-400" />
          Phiên chơi gần đây
        </h2>
        {sessions.isPending ? (
          <LoadingState />
        ) : sessions.isError ? (
          <ErrorState error={sessions.error} onRetry={() => void sessions.refetch()} />
        ) : sessions.data.items.length ? (
          <DataTable
            caption="Phiên chơi của tôi"
            rows={sessions.data.items}
            rowKey={(s) => s.id}
            columns={[
              {
                header: 'Máy',
                cell: (s) => <span className="font-mono font-semibold">{s.station.code}</span>,
              },
              { header: 'Bắt đầu', cell: (s) => formatLocal(s.startedAt) },
              {
                header: 'Trạng thái',
                cell: (s) => <StatusBadge status={s.status} label={SESSION_LABEL[s.status]} />,
              },
              {
                header: 'Tiền giờ',
                cell: (s) => (s.totalAmountVnd === null ? '—' : formatVnd(s.totalAmountVnd)),
              },
            ]}
          />
        ) : (
          <p className="workspace-panel workspace-muted p-6 text-sm">Bạn chưa có phiên chơi.</p>
        )}
      </div>
      <div className="space-y-3">
        <h2 className="flex items-center gap-2 text-sm font-semibold">
          <Wallet className="h-4 w-4 text-slate-400" />
          Giao dịch ví gần đây
        </h2>
        {transactions.isPending ? (
          <LoadingState />
        ) : transactions.isError ? (
          <ErrorState error={transactions.error} onRetry={() => void transactions.refetch()} />
        ) : transactions.data.items.length ? (
          <DataTable
            caption="Giao dịch ví của tôi"
            rows={transactions.data.items}
            rowKey={(t) => t.id}
            columns={[
              { header: 'Thời gian', cell: (t) => formatLocal(t.createdAt) },
              { header: 'Nội dung', cell: (t) => TRANSACTION_LABEL[t.type] ?? t.type },
              {
                header: 'Số tiền',
                cell: (t) => (
                  <span className={t.amountVnd > 0 ? 'text-success' : ''}>
                    {t.amountVnd > 0 ? '+' : ''}
                    {formatVnd(t.amountVnd)}
                  </span>
                ),
              },
            ]}
          />
        ) : (
          <p className="workspace-panel workspace-muted p-6 text-sm">Bạn chưa có giao dịch ví.</p>
        )}
      </div>
      <ClubGallery />
    </section>
  );
}
