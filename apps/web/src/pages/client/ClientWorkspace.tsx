import {
  Clock3,
  Gamepad2,
  Headset,
  House,
  LogOut,
  MessageCircle,
  Monitor,
  ReceiptText,
  ShieldCheck,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RoomPhoto } from '../../components/Brand';
import { formatDuration, formatLocal, formatVnd } from '../../lib/format';
import { ChatPanel } from '../chat/ChatPanel';
import type { ClientState } from '../chat/types';
import { ClientMenu } from '../orders/ClientMenu';
import { CustomerTopUpButton } from '../payments/CustomerTopUpDialog';
import './client-workspace.css';

type Panel = 'home' | 'chat' | 'menu';
export function ClientWorkspace({
  state,
  elapsed,
  cost,
  remaining,
  heartbeatOk,
  heartbeatError,
  connected,
  onEnd,
}: {
  state: ClientState;
  elapsed: number;
  cost: number;
  remaining: number;
  heartbeatOk: boolean;
  heartbeatError: string | null;
  connected: boolean;
  onEnd: () => void;
}) {
  const [panel, setPanel] = useState<Panel>('home');
  const [chatOpened, setChatOpened] = useState(false);
  const [menuOpened, setMenuOpened] = useState(false);
  const elapsedClock = [Math.floor(elapsed / 3600), Math.floor(elapsed / 60) % 60, elapsed % 60]
    .map((n) => String(n).padStart(2, '0'))
    .join(':');
  function openPanel(next: Panel) {
    setPanel(next);
    if (next === 'chat') setChatOpened(true);
    if (next === 'menu') setMenuOpened(true);
  }
  const tabs = [
    { value: 'home', label: 'Màn hình chính', icon: House },
    { value: 'menu', label: 'Gọi món', icon: UtensilsCrossed },
    { value: 'chat', label: 'Trò chuyện với quầy', icon: MessageCircle },
  ] as const;

  return (
    <div className={`client-workspace ${panel === 'chat' ? 'is-chat-view' : ''}`}>
      <div className="client-welcome">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-semibold tracking-tight sm:text-2xl">
            Chào {state.customerName}!
          </h1>
          <p className="mt-1 hidden text-sm text-slate-400 sm:block">
            Giờ chơi và dịch vụ của bạn, ngay tại {state.stationCode}.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2 text-xs text-slate-300">
          <span className={`h-2 w-2 rounded-full ${heartbeatOk ? 'bg-emerald-400' : 'bg-amber-400'}`} />
          <span>{heartbeatOk ? 'Đang kết nối với quầy' : 'Đang kết nối lại với quầy'}</span>
        </div>
      </div>

      <section aria-label="Thông tin giờ chơi" className="client-session-stats">
        <div className="client-stat">
          <span className="client-stat-label">
            <Wallet size={15} />
            Số dư ví
          </span>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="client-stat-value">{formatVnd(state.walletBalanceVnd)}</strong>
            <CustomerTopUpButton className="client-topup" />
          </div>
        </div>
        <div className="client-stat">
          <span className="client-stat-label">
            <Clock3 size={15} />
            Ước tính còn chơi được
          </span>
          <strong className="client-stat-value text-emerald-300">{formatDuration(remaining)}</strong>
        </div>
        <div className="client-stat">
          <span className="client-stat-label">
            <Gamepad2 size={15} />
            Thời gian đã chơi
          </span>
          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <strong className="client-stat-value">{elapsedClock}</strong>
            <span className="text-xs text-slate-400">{formatVnd(state.pricePerHourVnd)} / giờ</span>
          </div>
        </div>
        <div className="client-stat">
          <span className="client-stat-label">
            <ReceiptText size={15} />
            Tiền giờ hiện tại
          </span>
          <strong className="client-stat-value">{formatVnd(cost)}</strong>
        </div>
      </section>
      {heartbeatError && (
        <p
          role="alert"
          className="shrink-0 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-2 text-sm text-amber-200"
        >
          {heartbeatError}. Phiên chơi vẫn tiếp tục tính giờ; quầy có thể hỗ trợ kết thúc.
        </p>
      )}

      <div className="client-service-grid">
        <div className="client-service-area">
          <nav aria-label="Dịch vụ trên máy" className="client-service-tabs">
            {tabs.map(({ value, label, icon: Icon }) => (
              <button
                key={value}
                type="button"
                aria-pressed={panel === value}
                aria-label={label}
                onClick={() => openPanel(value)}
                className={panel === value ? 'is-active' : ''}
              >
                <Icon size={17} />
                <span>{label}</span>
              </button>
            ))}
          </nav>
          <div className="client-content">
            {panel === 'home' && (
              <div className="client-home-view">
                <section className="client-home-hero">
                  <div className="absolute inset-0">
                    <RoomPhoto room="lounge" decorative eager sizes="(min-width: 1280px) 70vw, 100vw" />
                  </div>
                  <div className="absolute inset-0 bg-gradient-to-r from-[#081629] via-[#081629]/90 to-[#081629]/20" />
                  <div className="relative max-w-lg">
                    <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-sky-300">
                      CYBRIX GAMING · {state.stationCode}
                    </p>
                    <h2 className="text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                      Vào trận thôi.
                      <br />
                      Quầy luôn ở đây.
                    </h2>
                    <p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">
                      Gọi món đến tận máy, nhắn quầy khi cần hỗ trợ và theo dõi giờ chơi ngay tại đây.
                    </p>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <button type="button" className="btn-primary" onClick={() => openPanel('menu')}>
                        <UtensilsCrossed size={18} />
                        Xem menu & gọi món
                      </button>
                      <button type="button" className="btn-secondary" onClick={() => openPanel('chat')}>
                        <Headset size={18} />
                        Nhờ quầy hỗ trợ
                      </button>
                    </div>
                  </div>
                </section>
              </div>
            )}
            {chatOpened && (
              <div hidden={panel !== 'chat'} className="client-panel client-panel-chat">
                <ChatPanel
                  sessionId={state.sessionId}
                  connected={connected}
                  allowSend={heartbeatOk}
                  visible={panel === 'chat'}
                />
              </div>
            )}
            {menuOpened && (
              <div hidden={panel !== 'menu'} className="client-panel client-panel-menu">
                <ClientMenu sessionId={state.sessionId} online={heartbeatOk} />
              </div>
            )}
          </div>
        </div>

        <aside className="client-session-aside" aria-label="Thông tin phiên và hỗ trợ">
          <div className="client-machine-summary">
            <div className="flex items-start justify-between">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-sky-400/20 bg-sky-400/10 text-sky-300">
                <Monitor size={22} />
              </span>
              <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-xs text-emerald-300">
                Đang chơi
              </span>
            </div>
            <p className="mt-4 font-mono text-3xl font-bold tracking-tight">{state.stationCode}</p>
            <p className="mt-1 truncate text-sm text-slate-300">{state.customerName}</p>
            <dl className="mt-5 space-y-3 border-t border-white/10 pt-4 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Bắt đầu</dt>
                <dd className="text-right">{formatLocal(state.startedAt)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-400">Đơn giá</dt>
                <dd>{formatVnd(state.pricePerHourVnd)}/giờ</dd>
              </div>
            </dl>
          </div>
          <div className="client-support-card">
            <Headset className="mb-3 h-6 w-6 text-sky-300" />
            <h2 className="text-sm font-semibold">Cần hỗ trợ tại máy?</h2>
            <p className="mt-2 text-xs leading-5 text-slate-400">
              Gửi tin nhắn để quầy biết đúng máy bạn đang sử dụng.
            </p>
            <button
              type="button"
              className="mt-4 flex items-center gap-2 text-sm font-medium text-sky-300 hover:text-sky-100"
              onClick={() => openPanel('chat')}
            >
              Mở hỗ trợ
              <Headset size={15} />
            </button>
          </div>
          <Link to="/orders" className="client-orders-link">
            <ReceiptText size={17} />
            Đơn gọi món của tôi
          </Link>
          <p className="mt-auto flex items-start gap-2 text-xs leading-5 text-slate-500">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            Thời gian còn lại là ước tính. Đóng cửa sổ không kết thúc phiên chơi.
          </p>
        </aside>
      </div>
      <div className="client-session-footer">
        <span className="flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck size={14} />
          <span>Đăng xuất & kết thúc phiên để dừng tính giờ.</span>
        </span>
        <button type="button" className="client-end-session" onClick={onEnd}>
          <LogOut size={16} />
          <span>Đăng xuất & kết thúc phiên</span>
        </button>
      </div>
    </div>
  );
}
