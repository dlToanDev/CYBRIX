import { AlertTriangle, ClipboardList, MessageCircle } from 'lucide-react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../api/client';
import { useEventStream } from '../api/useEventStream';
import { useChatEvents } from '../api/useChatEvents';
import { useAuth } from '../auth/AuthProvider';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { MemberLayout } from './MemberLayout';

export function AppLayout() {
  const inChat = useLocation().pathname === '/chat';
  const { can, user } = useAuth();
  const { connected } = useEventStream(can('stations.read'));
  const chat = useChatEvents(can('chat.manage') || user?.role === 'CUSTOMER');
  const online = can('stations.read') ? connected : chat.connected;
  const unread = useQuery({
    queryKey: ['chat-unread', user?.id],
    queryFn: () => apiFetch<{ count: number }>('/chat/unread-count'),
    enabled: can('chat.manage') || user?.role === 'CUSTOMER',
    refetchInterval: 15_000,
  });
  const pendingOrders = useQuery({
    queryKey: ['orders', 'pending-count', user?.id],
    queryFn: () => apiFetch<{ count: number }>('/orders/pending-count'),
    enabled: can('orders.manage'),
    refetchInterval: 5000,
  });

  if (user?.role === 'CUSTOMER') return <MemberLayout connected={chat.connected} />;

  return (
    <div className="workspace flex min-h-screen flex-col lg:flex-row">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar connected={online} />
        {!online && (
          <div
            role="status"
            className="flex items-center gap-2 border-b border-amber-200/80 bg-amber-500/10 px-6 py-2 text-xs font-medium text-amber-800 backdrop-blur-xs dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300"
          >
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
            <span>Mất kết nối cập nhật thời gian thực — đang tự kết nối lại…</span>
          </div>
        )}
        <main className="min-w-0 flex-1 p-4 sm:p-6 xl:p-8 2xl:p-10">
          <div className="mx-auto max-w-[1600px]">
            <Outlet context={{ chatConnected: chat.connected }} />
          </div>
        </main>
      </div>
      {!inChat && !!pendingOrders.data?.count && (
        <Link
          to="/orders"
          aria-label={`${pendingOrders.data.count} đơn gọi món chờ nhận`}
          className="fixed bottom-20 right-5 z-20 flex items-center gap-2 rounded-full bg-amber-500 px-4 py-3 text-sm font-semibold text-slate-950 shadow-lg"
        >
          <ClipboardList className="h-5 w-5" />
          Đơn mới
          <span className="rounded-full bg-white/30 px-2 py-0.5 text-xs">{pendingOrders.data.count}</span>
        </Link>
      )}
      {!inChat && !!unread.data?.count && (
        <Link
          to="/chat"
          aria-label={`${unread.data.count} tin nhắn chưa đọc`}
          className="fixed bottom-5 right-5 z-20 flex items-center gap-2 brand-notification rounded-full px-4 py-3 text-sm font-semibold shadow-lg"
        >
          <MessageCircle className="h-5 w-5" />
          Tin nhắn mới
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">{unread.data.count}</span>
        </Link>
      )}
    </div>
  );
}
