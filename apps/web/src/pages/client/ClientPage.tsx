import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Gamepad2, KeyRound, Monitor, ShieldCheck, UserRound } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError, apiFetch, newIdempotencyKey } from '../../api/client';
import type { Settlement } from '../../api/types';
import { useChatEvents } from '../../api/useChatEvents';
import { useAuth } from '../../auth/AuthProvider';
import { BrandLogo, RoomPhoto } from '../../components/Brand';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { ErrorState, LoadingState } from '../../components/States';
import { formatDuration, formatVnd } from '../../lib/format';
import type { ClientState } from '../chat/types';
import { CustomerTopUpButton } from '../payments/CustomerTopUpDialog';
import type { ClientStation } from './StationPicker';
import { StationRoom } from './StationRoom';
import { ClientWorkspace } from './ClientWorkspace';
import { useClientHeartbeat } from './useClientHeartbeat';
import { normalizeStationCode, rememberStation } from './station-binding';

const errorMessage = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Không kết nối được máy chủ, hãy thử lại';

export function ClientPage() {
  const { user, status, login, logout } = useAuth();
  const [params, setParams] = useSearchParams();
  const qc = useQueryClient();
  const [choosing, setChoosing] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [endKey, setEndKey] = useState(newIdempotencyKey);
  const [receipt, setReceipt] = useState<Settlement | null>(null);
  const [now, setNow] = useState(Date.now);
  const member = user?.role === 'CUSTOMER';
  const { connected } = useChatEvents(!!member);
  const current = useQuery({
    queryKey: ['client-current', user?.id],
    queryFn: () => apiFetch<ClientState | null>('/client/current'),
    enabled: !!member,
    refetchInterval: 10_000,
    staleTime: 0,
  });
  // Only an explicit selection or a server-attached active session identifies a machine.
  // A saved browser preference must never skip room selection for a new visit.
  const stationCode = params.has('station')
    ? normalizeStationCode(params.get('station'))
    : member && current.data?.attached && current.data.status === 'ACTIVE'
      ? current.data.stationCode
      : '';
  const mismatch =
    !!current.data?.attached && current.data.status === 'ACTIVE' && current.data.stationCode !== stationCode;
  const active = !!member && !!current.data?.attached && current.data.status === 'ACTIVE' && !mismatch;
  const showRoom = !active && !mismatch && (choosing || !stationCode);
  const { online: heartbeatOk, error: heartbeatError } = useClientHeartbeat(active, current.data?.sessionId);
  const account = useQuery({
    queryKey: ['my-account', user?.id],
    queryFn: () => apiFetch<{ walletBalanceVnd: number | null }>('/me'),
    enabled: !!member && !active,
    refetchInterval: 15_000,
  });
  const machines = useQuery({
    queryKey: ['client-stations', user?.id],
    queryFn: () => apiFetch<ClientStation[]>('/client/stations'),
    enabled: !!member && !active && !mismatch,
    refetchInterval: 15_000,
  });
  const selectedStation = machines.data?.find((station) => station.code === stationCode);
  const unavailable = !!machines.data && !!stationCode && (!selectedStation || !selectedStation.available);
  const emptyWallet = account.data?.walletBalanceVnd === 0;

  useEffect(() => {
    if (stationCode) rememberStation(stationCode);
  }, [stationCode]);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);

  function chooseStation(code: string) {
    const normalized = normalizeStationCode(code);
    if (!normalized) return;
    rememberStation(normalized);
    setParams({ station: normalized }, { replace: true });
    setChoosing(false);
    connect.reset();
  }
  function browseRoom() {
    setChoosing(true);
    setUsername('');
    setPassword('');
    connect.reset();
    setParams({}, { replace: true });
  }
  const connect = useMutation({
    mutationFn: async () => {
      if (!member) await login(username.trim(), password);
      // Room selection happens before credentials; only the authenticated API starts a session.
      if (!stationCode) return null;
      return apiFetch<ClientState>('/client/connect', { method: 'POST', json: { stationCode } });
    },
    onSuccess: (state) => {
      if (!state) return;
      setReceipt(null);
      setEndKey(newIdempotencyKey());
      if (user?.id) qc.setQueryData(['client-current', user.id], state);
      void qc.invalidateQueries({ queryKey: ['client-current'] });
      void qc.invalidateQueries({ queryKey: ['my-sessions'] });
    },
    onSettled: () => setPassword(''),
  });
  const end = useMutation({
    mutationFn: () => apiFetch<Settlement>('/client/end', { method: 'POST', idempotencyKey: endKey }),
    onSuccess: async (result) => {
      setReceipt(result);
      setConfirmEnd(false);
      await logout();
    },
  });
  const leaveCounter = useMutation({ mutationFn: logout });
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!connect.isPending && !unavailable && !mismatch) connect.mutate();
  }

  const state = active ? current.data! : null;
  const elapsed = state
    ? state.activeSeconds + Math.max(0, Math.floor((now - current.dataUpdatedAt) / 1000))
    : 0;
  const cost = state ? Math.ceil((elapsed * state.pricePerHourVnd) / 3600) : 0;
  const remaining =
    state && state.pricePerHourVnd > 0
      ? Math.max(0, Math.floor((state.walletBalanceVnd * 3600) / state.pricePerHourVnd) - elapsed)
      : 0;

  return (
    <div
      className={`dark workspace min-h-screen bg-[#050c18] text-[var(--ink)] ${state ? 'client-shell' : ''}`}
    >
      <header
        className={`border-b border-white/10 bg-[#081426] px-4 py-4 sm:px-8 ${state ? 'client-brandbar' : ''}`}
      >
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-4">
          <BrandLogo inverse subtitle="KHÔNG GIAN GAME THỦ" />
          <div className="flex flex-wrap items-center gap-3">
            {stationCode && !showRoom && (
              <span className="flex items-center gap-2 rounded-xl border border-sky-400/25 bg-sky-400/10 px-4 py-2.5 font-mono text-lg font-bold text-sky-200">
                <Monitor className="h-5 w-5" />
                {stationCode}
              </span>
            )}
            {member && (
              <Link to="/member" className="btn-secondary" title={user.username}>
                <UserRound className="h-5 w-5" />
                <span className="min-w-0 truncate">{user.username}</span>
              </Link>
            )}
          </div>
        </div>
      </header>
      <main className={state ? 'client-main' : 'mx-auto max-w-[1600px] space-y-6 p-4 sm:p-8'}>
        {receipt && (
          <section role="status" className="workspace-panel border-success/30 p-5">
            <h2 className="text-xl font-semibold text-success">Đã kết thúc phiên chơi</h2>
            <p className="mt-2">
              Đã chơi {formatDuration(receipt.activeSeconds)} · Tiền giờ {formatVnd(receipt.totalAmountVnd)}
            </p>
            <p className="workspace-muted mt-1">
              {receipt.paymentStatus === 'CONFIRMED'
                ? 'Đã thanh toán từ ví. Hẹn gặp lại bạn!'
                : `Còn phải trả ${formatVnd(receipt.amountDueVnd ?? receipt.totalAmountVnd)}. Vui lòng thanh toán tại quầy.`}
            </p>
          </section>
        )}
        {status === 'loading' || (member && current.isPending) ? (
          <LoadingState />
        ) : member && current.isError ? (
          <ErrorState error={current.error} onRetry={() => void current.refetch()} />
        ) : showRoom ? (
          <StationRoom onSelect={chooseStation} />
        ) : state ? (
          <ClientWorkspace
            key={state.sessionId}
            state={state}
            elapsed={elapsed}
            cost={cost}
            remaining={remaining}
            heartbeatOk={heartbeatOk}
            heartbeatError={heartbeatError}
            connected={connected}
            onEnd={() => setConfirmEnd(true)}
          />
        ) : (
          <div className="grid min-h-[calc(100dvh-180px)] items-stretch gap-6 lg:grid-cols-[1.1fr_1fr]">
            <aside className="brand-hero relative isolate flex min-h-[300px] flex-col justify-end overflow-hidden rounded-2xl p-6 sm:p-10">
              <div className="absolute inset-0 -z-20">
                <RoomPhoto room="lounge" eager decorative sizes="(min-width: 1024px) 50vw, 100vw" />
              </div>
              <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#050c18] via-[#050c18]/35 to-transparent" />
              <p className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-sky-200">
                YOUR GAME STARTS HERE
              </p>
              <h1 className="text-4xl font-bold leading-tight sm:text-5xl">
                {stationCode ? `Máy ${stationCode}` : 'Chào mừng đến CYBRIX'}
              </h1>
              <p className="mt-5 max-w-md text-base leading-7 text-slate-200">
                {stationCode
                  ? 'Ngồi xuống, đăng nhập và tận hưởng giờ chơi của bạn.'
                  : 'Đi đến một máy trống trong phòng 3D, đăng nhập và bắt đầu cuộc chơi.'}
              </p>
              <div className="mt-8 flex items-center gap-2 border-t border-white/15 pt-5 text-xs text-slate-300">
                <ShieldCheck className="h-5 w-5 shrink-0 text-sky-300" />
                Tài khoản được cấp và hỗ trợ tại quầy CYBRIX.
              </div>
            </aside>
            <section className="workspace-panel flex min-w-0 flex-col justify-center p-5 sm:p-8 xl:p-10">
              {user && !member ? (
                <div className="space-y-4">
                  <h2 className="text-2xl font-semibold">Đăng nhập bằng tài khoản khách</h2>
                  <p className="text-sky-200">Bạn đã chọn {stationCode}.</p>
                  <p className="workspace-muted">
                    Bạn đang dùng tài khoản quản lý. Mở màn hình máy bằng trình duyệt riêng hoặc cửa sổ ẩn
                    danh để giữ quầy hoạt động, hoặc đăng xuất quản lý bên dưới rồi nhập tài khoản khách. Đăng
                    xuất sẽ áp dụng cho cả các tab quầy trong cùng trình duyệt.
                  </p>
                  <button
                    type="button"
                    className="btn-primary"
                    disabled={leaveCounter.isPending}
                    onClick={() => leaveCounter.mutate()}
                  >
                    {leaveCounter.isPending ? 'Đang đăng xuất…' : 'Đăng xuất quản lý để đăng nhập khách'}
                  </button>
                  {leaveCounter.isError && (
                    <p role="alert" className="field-error">
                      {errorMessage(leaveCounter.error)}
                    </p>
                  )}
                  <button type="button" className="btn-secondary" onClick={browseRoom}>
                    Chọn máy trong phòng 3D
                  </button>
                  <Link to="/" className="btn-secondary">
                    Về màn hình quản lý
                  </Link>
                </div>
              ) : mismatch ? (
                <div className="space-y-4">
                  <h2 className="text-2xl font-semibold">
                    Tài khoản đang chơi ở {current.data!.stationCode}
                  </h2>
                  <p className="workspace-muted">
                    Bạn đang mở màn hình {stationCode || 'chưa thiết lập'}. Hãy kết thúc phiên cũ tại quầy
                    trước khi chuyển máy.
                  </p>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => chooseStation(current.data!.stationCode)}
                  >
                    Về màn hình {current.data!.stationCode}
                  </button>
                </div>
              ) : (
                <>
                  <div className="mb-7">
                    <p className="workspace-eyebrow mb-3">
                      {member ? `Xin chào ${user.username}` : 'Sẵn sàng cho trận tiếp theo?'}
                    </p>
                    <h2 className="text-3xl font-bold">
                      {member ? 'Bắt đầu giờ chơi' : 'Đăng nhập vào máy'}
                    </h2>
                    <p className="workspace-muted mt-3">
                      {stationCode
                        ? `Bạn đang sử dụng ${stationCode}.`
                        : 'Chọn một máy trong phòng 3D trước khi đăng nhập.'}
                    </p>
                  </div>
                  {member && (
                    <div
                      role="region"
                      aria-label="Số dư trước khi chơi"
                      className="mb-6 space-y-4 rounded-xl border border-sky-400/20 bg-sky-400/5 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="workspace-muted text-xs">Số dư ví</p>
                          <p className="mt-1 text-2xl font-bold">
                            {account.isPending
                              ? 'Đang tải…'
                              : account.isError
                                ? 'Chưa tải được số dư'
                                : account.data?.walletBalanceVnd == null
                                  ? 'Chưa có ví'
                                  : formatVnd(account.data.walletBalanceVnd)}
                          </p>
                        </div>
                        <CustomerTopUpButton />
                      </div>
                      {emptyWallet && (
                        <p className="text-sm text-amber-200">
                          Nạp tiền vào ví để bắt đầu. Sau khi quầy xác nhận, bạn có thể dùng máy.
                        </p>
                      )}
                    </div>
                  )}
                  <form onSubmit={submit} className="space-y-5">
                    {!member && (
                      <>
                        <div>
                          <label className="label" htmlFor="client-username">
                            Tên đăng nhập
                          </label>
                          <input
                            id="client-username"
                            className="input"
                            value={username}
                            autoComplete="username"
                            placeholder="Tài khoản do quầy cấp"
                            onChange={(event) => setUsername(event.target.value)}
                            required
                            disabled={connect.isPending}
                          />
                        </div>
                        <div>
                          <label className="label" htmlFor="client-password">
                            Mật khẩu
                          </label>
                          <input
                            id="client-password"
                            type="password"
                            className="input"
                            value={password}
                            autoComplete="current-password"
                            placeholder="Nhập mật khẩu"
                            onChange={(event) => setPassword(event.target.value)}
                            required
                            disabled={connect.isPending}
                          />
                        </div>
                      </>
                    )}
                    {unavailable && (
                      <p role="alert" className="rounded-xl bg-amber-500/10 p-4 text-amber-200">
                        {!selectedStation
                          ? 'Máy này chưa có trong hệ thống.'
                          : selectedStation.maintenance
                            ? 'Máy đang bảo trì.'
                            : 'Máy đang có khách sử dụng.'}{' '}
                        Chọn máy khác hoặc nhờ quầy hỗ trợ.
                      </p>
                    )}
                    {connect.isError && (
                      <p role="alert" className="field-error">
                        {errorMessage(connect.error)}
                      </p>
                    )}
                    <button
                      className="btn-primary w-full"
                      disabled={connect.isPending || unavailable || (member && emptyWallet)}
                    >
                      <Gamepad2 className="h-5 w-5" />
                      {connect.isPending
                        ? 'Đang kết nối…'
                        : member
                          ? 'Bắt đầu sử dụng máy'
                          : stationCode
                            ? 'Đăng nhập vào máy'
                            : 'Đăng nhập'}
                    </button>
                    <p className="workspace-muted text-xs leading-6">
                      {stationCode
                        ? 'Giờ chơi bắt đầu khi đăng nhập máy thành công. Chọn Đăng xuất & kết thúc phiên để dừng tính giờ.'
                        : 'Chọn máy chưa bắt đầu tính giờ. Bạn xác nhận bắt đầu ở bước tiếp theo.'}
                    </p>
                  </form>
                  <div className="mt-6 flex flex-wrap justify-between gap-3 border-t border-[var(--line)] pt-5">
                    <button
                      type="button"
                      className="btn-secondary"
                      disabled={connect.isPending}
                      onClick={browseRoom}
                    >
                      <Monitor className="h-4 w-4" />
                      Chọn máy trong phòng 3D
                    </button>
                    {member && (
                      <button
                        type="button"
                        className="btn-secondary"
                        disabled={connect.isPending}
                        onClick={() => void logout()}
                      >
                        Đổi tài khoản
                      </button>
                    )}
                  </div>
                </>
              )}
              {member && !mismatch && (
                <Link
                  to="/account"
                  className="mt-5 flex min-h-11 items-center justify-center gap-2 text-xs text-sky-300"
                >
                  <KeyRound className="h-4 w-4" />
                  Đổi mật khẩu
                </Link>
              )}
            </section>
          </div>
        )}
      </main>
      {confirmEnd && (
        <ConfirmDialog
          title="Kết thúc phiên chơi?"
          message={
            end.isError
              ? errorMessage(end.error)
              : `Kết thúc phiên tại ${stationCode}, chốt tiền giờ và thanh toán bằng ví. Nếu ví không đủ, bạn thanh toán phần phí tại quầy.`
          }
          confirmLabel="Kết thúc & thanh toán"
          busy={end.isPending}
          onCancel={() => setConfirmEnd(false)}
          onConfirm={() => end.mutate()}
        />
      )}
    </div>
  );
}
