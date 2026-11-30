import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, MessageCircle, Monitor, RefreshCw, UtensilsCrossed } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { ChatPanel } from './ChatPanel';
import type { Conversation } from './types';

export function ChatPage({ connected }: { connected?: boolean }) {
  const outlet = useOutletContext<{ chatConnected: boolean } | undefined>();
  const { user, can } = useAuth();
  const [params, setParams] = useSearchParams();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('all');
  const [desktop, setDesktop] = useState(
    () => typeof window.matchMedia !== 'function' || window.matchMedia('(min-width: 768px)').matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const media = window.matchMedia('(min-width: 768px)');
    const update = () => setDesktop(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const pending = useQuery({
    queryKey: ['orders', 'pending-count', user?.id],
    queryFn: () => apiFetch<{ count: number }>('/orders/pending-count'),
    enabled: can('orders.manage'),
    refetchInterval: 5000,
  });
  const q = useQuery({
    queryKey: ['chat-inbox', user?.id, page, filter],
    queryFn: () =>
      apiFetch<{ items: Conversation[]; total: number }>(
        `/chat/conversations?page=${page}&limit=20&filter=${filter}`,
      ),
    refetchInterval: 10_000,
  });
  const selected = params.get('session') ?? q.data?.items[0]?.sessionId;
  return (
    <section className="chat-page">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="workspace-heading">{can('chat.manage') ? 'Chat với máy khách' : 'Chat với quầy'}</h1>
          <p className="workspace-muted mt-2 text-sm">
            {can('chat.manage')
              ? 'Hỗ trợ khách theo đúng máy và phiên chơi. Tin mới được cập nhật trực tiếp.'
              : 'Xem trò chuyện trong các phiên chơi của bạn. Gửi tin tại màn hình máy khách.'}
          </p>
        </div>
        {pending.data?.count ? (
          <Link to="/orders" className="btn-secondary !text-xs">
            <UtensilsCrossed size={15} />
            Đơn mới
            <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-amber-600 dark:text-amber-300">
              {pending.data.count}
            </span>
          </Link>
        ) : (
          <MessageCircle className="h-6 w-6 text-brand" />
        )}
      </div>
      <div className={`chat-workspace ${params.has('session') ? 'is-thread-open' : ''}`}>
        <div className="chat-inbox">
          <div className="flex items-center gap-2 border-b border-[var(--line)] p-3">
            <select
              className="input"
              aria-label="Lọc cuộc trò chuyện"
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">Tất cả cuộc trò chuyện</option>
              <option value="online">Máy đang kết nối</option>
            </select>
            <button
              className="btn-secondary"
              onClick={() => void q.refetch()}
              aria-label="Làm mới trò chuyện"
            >
              <RefreshCw className="h-4 w-4" />
            </button>
          </div>
          {q.isPending ? (
            <LoadingState />
          ) : q.isError ? (
            <div className="p-3">
              <ErrorState error={q.error} onRetry={() => void q.refetch()} />
            </div>
          ) : (
            <>
              {!q.data.items.length && (
                <div className="p-3">
                  <EmptyState message="Chưa có cuộc trò chuyện" />
                </div>
              )}
              <div className="chat-inbox-list">
                {q.data.items.map((c) => (
                  <button
                    key={c.sessionId}
                    type="button"
                    aria-pressed={selected === c.sessionId}
                    className={`chat-inbox-item ${selected === c.sessionId ? 'is-selected' : ''}`}
                    onClick={() => setParams({ session: c.sessionId })}
                  >
                    <div className="chat-inbox-avatar">
                      <Monitor className="h-5 w-5 text-slate-500" />
                      <span
                        className={`absolute -bottom-0.5 -right-1 h-2 w-2 rounded-full border border-white ${c.online ? 'bg-emerald-500' : 'bg-slate-400'}`}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <strong className="font-mono text-sm">{c.stationCode}</strong>
                        {!!c.unreadCount && (
                          <span
                            className="brand-notification rounded-full px-1.5 py-0.5 text-xs font-bold"
                            aria-label={`${c.unreadCount} tin chưa đọc`}
                          >
                            {c.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-[13px] font-medium">{c.customerName}</p>
                      <p className="workspace-muted mt-1.5 truncate text-xs">
                        {c.latestMessage?.content ??
                          (c.online ? 'Máy đã đăng nhập · Chưa có tin nhắn' : 'Máy đang ngắt kết nối')}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between gap-2 p-3 text-xs text-slate-500">
                <span>Trang {page}</span>
                <div className="flex gap-2">
                  <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                    Trước
                  </button>
                  <button
                    className="btn-secondary"
                    disabled={page * 20 >= q.data.total}
                    onClick={() => setPage(page + 1)}
                  >
                    Sau
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
        <div className="chat-thread">
          <button
            type="button"
            className="chat-mobile-back"
            onClick={() =>
              setParams((old) => {
                const next = new URLSearchParams(old);
                next.delete('session');
                return next;
              })
            }
          >
            <ArrowLeft size={17} />
            Cuộc trò chuyện
          </button>
          {selected ? (
            <ChatPanel
              key={selected}
              sessionId={selected}
              connected={connected ?? outlet?.chatConnected ?? false}
              visible={desktop || params.has('session')}
            />
          ) : (
            <div className="workspace-panel flex min-h-[400px] items-center justify-center p-6 text-sm text-slate-500">
              Chọn cuộc trò chuyện để hỗ trợ khách.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
