import { useInfiniteQuery, useMutation, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import {
  ArrowDown,
  Check,
  Headset,
  LoaderCircle,
  MessageCircle,
  Monitor,
  Send,
  Sparkles,
} from 'lucide-react';
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, apiFetch, newIdempotencyKey } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { ErrorState, LoadingState } from '../../components/States';
import { APP_TIMEZONE, formatLocal } from '../../lib/format';
import type { ChatHistory, ChatMessage } from './types';
import './chat.css';

const timeFormat = new Intl.DateTimeFormat('vi-VN', {
  timeZone: APP_TIMEZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function ChatPanel({
  sessionId,
  connected = false,
  allowSend = true,
  visible = true,
}: {
  sessionId: string;
  connected?: boolean;
  allowSend?: boolean;
  visible?: boolean;
}) {
  const { user, can } = useAuth();
  const staff = can('chat.manage');
  const qc = useQueryClient();
  const queryKey = ['chat-messages', user?.id, sessionId];
  const [text, setText] = useState('');
  const [messageId, setMessageId] = useState(newIdempotencyKey);
  const scroll = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const historyAnchor = useRef<{ height: number; top: number; pages: number } | null>(null);
  const nearBottom = useRef(true);
  const [atBottom, setAtBottom] = useState(true);
  const readThrough = useRef('');
  const [pageVisible, setPageVisible] = useState(document.visibilityState !== 'hidden');
  useEffect(() => {
    const update = () => setPageVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  const q = useInfiniteQuery({
    queryKey,
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      apiFetch<ChatHistory>(
        `/chat/sessions/${sessionId}/messages?limit=50${pageParam ? `&before=${pageParam}` : ''}`,
      ),
    getNextPageParam: (page) => (page.hasMore ? page.items[0]?.id : undefined),
    refetchInterval: 10_000,
    staleTime: 0,
  });
  const first = q.data?.pages[0];
  const latestId = first?.items.at(-1)?.id ?? '';
  const send = useMutation({
    mutationFn: (body: { content: string; clientMessageId: string }) =>
      apiFetch<ChatMessage>(`/chat/sessions/${sessionId}/messages`, { method: 'POST', json: body }),
    onSuccess: (message) => {
      setText('');
      setMessageId(newIdempotencyKey());
      nearBottom.current = true;
      setAtBottom(true);
      qc.setQueryData<InfiniteData<ChatHistory>>(queryKey, (old) =>
        old
          ? {
              ...old,
              pages: old.pages.map((page, index) =>
                index || page.items.some((m) => m.id === message.id)
                  ? page
                  : { ...page, items: [...page.items, message] },
              ),
            }
          : old,
      );
      void qc.invalidateQueries({ queryKey });
      void qc.invalidateQueries({ queryKey: ['chat-inbox', user?.id] });
    },
  });
  useLayoutEffect(() => {
    const el = scroll.current;
    if (!visible || !el) return;
    if (historyAnchor.current) {
      if ((q.data?.pages.length ?? 0) > historyAnchor.current.pages) {
        el.scrollTop = historyAnchor.current.top + el.scrollHeight - historyAnchor.current.height;
        historyAnchor.current = null;
      }
    } else if (nearBottom.current) el.scrollTop = el.scrollHeight;
  }, [latestId, visible, q.data?.pages.length]);
  useLayoutEffect(() => {
    if (!visible || !input.current) return;
    input.current.style.height = '44px';
    input.current.style.height = `${Math.min(112, Math.max(44, input.current.scrollHeight))}px`;
  }, [text, visible, q.isPending]);
  useEffect(() => {
    if (!visible || !pageVisible || !latestId || !atBottom || readThrough.current === latestId) return;
    readThrough.current = latestId;
    void apiFetch(`/chat/sessions/${sessionId}/read`, { method: 'POST', json: { messageId: latestId } })
      .then(() =>
        Promise.all([
          qc.invalidateQueries({ queryKey: ['chat-inbox', user?.id] }),
          qc.invalidateQueries({ queryKey: ['chat-unread', user?.id] }),
          qc.invalidateQueries({ queryKey: ['floor-plan', user?.id] }),
        ]),
      )
      .catch(() => {
        readThrough.current = '';
      });
  }, [latestId, atBottom, visible, pageVisible, sessionId, user?.id, qc]);
  function sendText() {
    if (!first?.conversation.canSend || !allowSend || !text.trim() || send.isPending) return;
    send.mutate({ content: text.trim(), clientMessageId: messageId });
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    sendText();
  }
  function changeDraft(value: string) {
    setText(value);
    if (send.isError) {
      setMessageId(newIdempotencyKey());
      send.reset();
    }
  }
  if (q.isPending)
    return (
      <section className="chat-panel chat-panel-loading">
        <LoadingState />
      </section>
    );
  if (q.isError)
    return (
      <section className="chat-panel chat-panel-loading">
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      </section>
    );
  const c = first!.conversation;
  const canSend = c.canSend && allowSend;
  const ended = c.status === 'ENDED' || c.status === 'CANCELLED';
  const messages = [...q.data.pages].reverse().flatMap((p) => p.items);
  const suggestions = staff
    ? [
        { label: 'Đã nhận yêu cầu', text: 'Quầy đã nhận yêu cầu của bạn.' },
        { label: 'Khách chờ một chút', text: 'Bạn chờ một chút nhé.' },
        { label: 'Đến hỗ trợ', text: 'Nhân viên sẽ đến hỗ trợ tại máy.' },
      ]
    : [
        { label: 'Máy bị lag', text: 'Máy của em đang bị lag.' },
        { label: 'Tài khoản', text: 'Em cần hỗ trợ tài khoản.' },
        { label: 'Giờ chơi', text: 'Cho em hỏi về giờ chơi.' },
      ];
  return (
    <section className="chat-panel" aria-label={`Trò chuyện ${c.stationCode}`}>
      <header className="chat-panel-header">
        <div className={`chat-contact-avatar ${staff ? 'is-station' : ''}`}>
          {staff ? <Monitor size={22} /> : <Headset size={23} />}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-base font-semibold">
            {staff ? `${c.stationCode} · ${c.customerName}` : 'Quầy CYBRIX'}
          </h2>
          <p className="chat-contact-status">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${c.online ? 'bg-emerald-400' : 'bg-slate-400'}`}
            />
            {ended
              ? 'Phiên đã kết thúc · Lịch sử trò chuyện'
              : staff
                ? c.online
                  ? 'Máy khách đang kết nối'
                  : 'Máy khách đã ngắt kết nối'
                : `Hỗ trợ tại ${c.stationCode}`}
          </p>
        </div>
        <span className={`chat-sync-state ${connected ? 'is-connected' : ''}`}>
          {connected ? (
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
          ) : (
            <LoaderCircle size={13} className="motion-safe:animate-spin" />
          )}
          <span>{connected ? 'Trực tiếp' : 'Đang đồng bộ'}</span>
        </span>
      </header>
      <div className="chat-history-wrap">
        <div
          ref={scroll}
          className="chat-history"
          role="log"
          aria-label="Tin nhắn trong cuộc trò chuyện"
          aria-live={visible ? 'polite' : 'off'}
          aria-relevant="additions"
          onScroll={() => {
            const el = scroll.current!;
            nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 64;
            setAtBottom(nearBottom.current);
          }}
        >
          {q.hasNextPage && (
            <button
              type="button"
              className="chat-history-more"
              disabled={q.isFetchingNextPage}
              onClick={() => {
                nearBottom.current = false;
                setAtBottom(false);
                if (scroll.current)
                  historyAnchor.current = {
                    height: scroll.current.scrollHeight,
                    top: scroll.current.scrollTop,
                    pages: q.data.pages.length,
                  };
                void q.fetchNextPage().then((result) => {
                  if (result.isError) historyAnchor.current = null;
                });
              }}
            >
              {q.isFetchingNextPage ? 'Đang tải…' : 'Xem tin cũ hơn'}
            </button>
          )}
          {!messages.length && (
            <div className="chat-empty">
              <div className="chat-empty-icon">
                <Headset size={32} strokeWidth={1.5} />
              </div>
              <h3>{staff ? 'Bắt đầu trò chuyện' : 'Bạn cần hỗ trợ gì?'}</h3>
              <p>
                {staff
                  ? `Trao đổi với khách tại ${c.stationCode}. Lịch sử được lưu theo phiên chơi.`
                  : 'Nhắn cho quầy về máy, tài khoản hoặc giờ chơi. Quầy sẽ nhận được mã máy của bạn.'}
              </p>
              {canSend && (
                <div className="chat-suggestions" aria-label="Gợi ý tin nhắn">
                  {suggestions.map((suggestion) => (
                    <button
                      key={suggestion.label}
                      type="button"
                      onClick={() => {
                        changeDraft(suggestion.text);
                        input.current?.focus();
                      }}
                    >
                      <MessageCircle size={14} />
                      {suggestion.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
          {messages.map((m, index) => {
            const previous = messages[index - 1];
            const date = formatLocal(m.createdAt).slice(0, 10);
            const showDate = !previous || formatLocal(previous.createdAt).slice(0, 10) !== date;
            const grouped =
              !showDate &&
              previous?.mine === m.mine &&
              previous.senderName === m.senderName &&
              previous.senderKind === m.senderKind;
            return (
              <Fragment key={m.id}>
                {showDate && (
                  <div className="chat-date-divider">
                    <span>{date}</span>
                  </div>
                )}
                <div
                  className={`chat-message ${m.mine ? 'is-mine' : 'is-incoming'} ${grouped ? 'is-grouped' : ''}`}
                  data-message-side={m.mine ? 'outgoing' : 'incoming'}
                >
                  {!m.mine && (
                    <span className={`chat-message-avatar ${grouped ? 'is-muted' : ''}`} aria-hidden="true">
                      {m.senderKind === 'STAFF' ? <Headset size={15} /> : <Monitor size={15} />}
                    </span>
                  )}
                  <div className="chat-message-content">
                    {!grouped && (
                      <p className="chat-sender-name">
                        {m.mine ? 'Bạn' : m.senderKind === 'STAFF' ? `Quầy · ${m.senderName}` : m.senderName}
                      </p>
                    )}
                    <div className="chat-bubble">{m.content}</div>
                    <div className="chat-message-meta">
                      <time dateTime={m.createdAt} title={formatLocal(m.createdAt)}>
                        {timeFormat.format(new Date(m.createdAt))}
                      </time>
                      {m.mine && index === messages.length - 1 && (
                        <span className="inline-flex items-center gap-1">
                          <Check size={12} />
                          Đã gửi
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Fragment>
            );
          })}
        </div>
        {!atBottom && messages.length > 0 && (
          <button
            type="button"
            className="chat-jump-latest"
            onClick={() => {
              historyAnchor.current = null;
              if (scroll.current) scroll.current.scrollTop = scroll.current.scrollHeight;
              nearBottom.current = true;
              setAtBottom(true);
            }}
          >
            <ArrowDown size={14} />
            Về tin mới nhất
          </button>
        )}
      </div>
      <form onSubmit={submit} className="chat-composer">
        {!canSend && (
          <p role="status" className="chat-readonly-note">
            {!allowSend && c.canSend
              ? 'Đang khôi phục kết nối máy. Bạn có thể gửi tin khi kết nối sẵn sàng.'
              : !c.online
                ? 'Chỉ gửi tin khi máy khách đang kết nối và phiên chơi đang hoạt động.'
                : 'Hãy gửi tin tại màn hình máy khách đã đăng nhập tài khoản của bạn.'}
          </p>
        )}
        {send.isError && (
          <p role="alert" className="chat-send-error">
            {send.error instanceof ApiError
              ? send.error.message
              : 'Gửi tin chưa thành công. Bấm Gửi để thử lại.'}
          </p>
        )}
        <div className="chat-compose-box">
          <textarea
            ref={input}
            aria-label="Nội dung tin nhắn"
            value={text}
            onChange={(e) => changeDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                sendText();
              }
            }}
            maxLength={2000}
            disabled={!canSend || send.isPending}
            placeholder={
              canSend
                ? staff
                  ? `Nhắn đến ${c.stationCode}…`
                  : 'Nhắn cho quầy CYBRIX…'
                : 'Cuộc trò chuyện đang ở chế độ xem'
            }
            rows={1}
          />
          <button
            type="submit"
            className="chat-send-button"
            disabled={!canSend || !text.trim() || send.isPending}
            aria-label="Gửi tin nhắn"
            title="Gửi tin nhắn (Enter)"
          >
            {send.isPending ? (
              <LoaderCircle size={18} className="motion-safe:animate-spin" />
            ) : (
              <Send size={18} />
            )}
            <span className="hidden sm:inline">{send.isPending ? 'Đang gửi…' : 'Gửi'}</span>
          </button>
        </div>
        <div className="chat-composer-hint">
          <span className="inline-flex items-center gap-1.5">
            {send.isPending ? (
              <>
                <LoaderCircle size={12} className="motion-safe:animate-spin" />
                Đang gửi tin nhắn…
              </>
            ) : (
              <>
                <Sparkles size={12} />
                <span>
                  Enter để gửi<span className="hidden sm:inline"> · Shift + Enter xuống dòng</span>
                </span>
              </>
            )}
          </span>
          <span className={text.length > 1900 ? 'text-amber-500' : ''}>{text.length}/2000</span>
        </div>
      </form>
    </section>
  );
}
