import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { ApiError } from '../../api/client';
import { ADMIN_USER, renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import { DashboardPage } from '../dashboard/DashboardPage';
import { ClientPage } from './ClientPage';
import { STATION_STORAGE_KEY } from './station-binding';
import type { RoomZone } from './room-world';

vi.mock('./room-scene', () => ({
  createRoomScene: vi.fn(
    (
      _canvas: HTMLCanvasElement,
      zone: RoomZone,
      options: {
        onArrive: (code: string) => void;
        placeLabel: (code: string, x: number, y: number, visible: boolean) => void;
      },
    ) => {
      zone.stations.forEach((s, i) => options.placeLabel(s.code, 100 + i * 80, 150, true));
      return {
        select: options.onArrive,
        update: vi.fn(),
        destroy: vi.fn(),
        stop: vi.fn(),
        move: vi.fn(),
        reset: vi.fn(),
        zoom: vi.fn(),
      };
    },
  ),
}));

const member = { id: 'member1', username: 'minhanh', role: 'CUSTOMER', permissions: ['self.read'] };
const stations = [
  { code: 'PC-03', zoneName: 'Khu Standard', available: true },
  { code: 'VIP-17', zoneName: 'Khu VIP', available: true },
  { code: 'PC-09', zoneName: 'Khu Standard', available: false },
  { code: 'PC-12', zoneName: 'Khu Standard', available: false, maintenance: true },
];
const room = {
  generatedAt: '2026-11-27T07:00:00Z',
  zones: [
    {
      code: 'STD',
      name: 'Khu Standard',
      columns: 4,
      rows: 1,
      stations: stations.map((s, column) => ({ ...s, name: s.code, row: 0, column })),
    },
  ],
};
const playing = {
  sessionId: 'session1',
  stationCode: 'VIP-17',
  customerName: 'Minh Anh',
  status: 'ACTIVE',
  attached: true,
  online: true,
  startedAt: '2026-11-26T03:00:00Z',
  activeSeconds: 3600,
  estimatedAmountVnd: 15000,
  pricePerHourVnd: 15000,
  walletBalanceVnd: 50000,
};
function routes(current: typeof playing | null = null) {
  return {
    'GET /api/v1/client/room': () => ({ status: 200, body: room }),
    'GET /api/v1/client/room/current': () => ({ status: 200, body: room }),
    'GET /api/v1/client/current': () => ({ status: 200, body: current }),
    'GET /api/v1/client/stations': () => ({ status: 200, body: stations }),
    'GET /api/v1/me': () => ({ status: 200, body: { walletBalanceVnd: 50000 } }),
    'POST /api/v1/client/heartbeat': () => ({ status: 200, body: current }),
  };
}
const connectCalls = (calls: { url: string; init?: RequestInit }[]) =>
  calls.filter((call) => call.url.endsWith('/client/connect'));
afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

it('shows the 3D room before credentials and does not authenticate or start a session when choosing a machine', async () => {
  const login = vi.fn().mockResolvedValue(undefined);
  const { calls } = stubFetch(routes());
  renderWithProviders(<ClientPage />, { user: null, route: '/client', auth: { login } });
  expect(screen.queryByLabelText('Mã máy')).toBeNull();
  expect(screen.queryByText(/PC-08/)).toBeNull();
  expect(await screen.findByRole('heading', { name: 'Phòng máy 3D' })).toBeVisible();
  expect(screen.queryByLabelText('Tên đăng nhập')).toBeNull();
  await userEvent.click(await screen.findByRole('button', { name: 'Đi đến máy VIP-17' }));
  expect(await screen.findByRole('heading', { name: 'Máy VIP-17' })).toBeVisible();
  expect(screen.getByLabelText('Tên đăng nhập')).toBeVisible();
  expect(login).not.toHaveBeenCalled();
  expect(connectCalls(calls)).toHaveLength(0);
});

it('logs into the station supplied by its own URL and remembers that station', async () => {
  const login = vi.fn().mockResolvedValue(undefined);
  const { calls } = stubFetch({ 'POST /api/v1/client/connect': () => ({ status: 200, body: playing }) });
  renderWithProviders(<ClientPage />, { user: null, route: '/client?station=VIP-17', auth: { login } });
  expect(screen.getByRole('heading', { name: 'Máy VIP-17' })).toBeInTheDocument();
  expect(screen.queryByLabelText('Mã máy')).toBeNull();
  await userEvent.type(screen.getByLabelText('Tên đăng nhập'), 'minhanh');
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'secret12345');
  await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập vào máy' }));
  await waitFor(() => expect(connectCalls(calls)).toHaveLength(1));
  expect(JSON.parse(String(connectCalls(calls)[0].init?.body))).toEqual({ stationCode: 'VIP-17' });
  expect(localStorage.getItem(STATION_STORAGE_KEY)).toBe('VIP-17');
  expect(screen.getByLabelText('Mật khẩu')).toHaveValue('');
});

it('does not call connect when the login fails', async () => {
  const login = vi
    .fn()
    .mockRejectedValue(new ApiError(401, 'UNAUTHENTICATED', 'Sai thông tin đăng nhập', 'r1'));
  const { calls } = stubFetch({});
  renderWithProviders(<ClientPage />, { user: null, route: '/client?station=PC-03', auth: { login } });
  await userEvent.type(screen.getByLabelText('Tên đăng nhập'), 'minhanh');
  await userEvent.type(screen.getByLabelText('Mật khẩu'), 'wrong-password');
  await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập vào máy' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Sai thông tin đăng nhập');
  expect(calls).toHaveLength(0);
});

it('shows real stations, disables busy/maintenance machines, and requires a separate start after selection', async () => {
  let current: typeof playing | null = null;
  const { calls } = stubFetch({
    ...routes(),
    'GET /api/v1/client/current': () => ({ status: 200, body: current }),
    'POST /api/v1/client/heartbeat': () => ({ status: 200, body: current }),
    'POST /api/v1/client/connect': () => {
      current = playing;
      return { status: 200, body: current };
    },
  });
  renderWithProviders(<ClientPage />, { user: member, route: '/client' });
  expect(await screen.findByRole('heading', { name: 'Phòng máy 3D' })).toBeInTheDocument();
  expect(await screen.findByRole('button', { name: 'Đi đến máy PC-09' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Đi đến máy PC-12' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Đi đến máy VIP-17' }));
  expect(connectCalls(calls)).toHaveLength(0);
  expect(localStorage.getItem(STATION_STORAGE_KEY)).toBe('VIP-17');
  await userEvent.click(screen.getByRole('button', { name: 'Bắt đầu sử dụng máy' }));
  expect(await screen.findByRole('heading', { name: 'Chào Minh Anh!' })).toBeInTheDocument();
  expect(JSON.parse(String(connectCalls(calls)[0].init?.body))).toEqual({ stationCode: 'VIP-17' });
});

it('shows the room on an unbound URL even with a saved machine, while an explicit URL selects that machine', async () => {
  localStorage.setItem(STATION_STORAGE_KEY, 'PC-03');
  stubFetch(routes());
  const page = renderWithProviders(<ClientPage />, { user: member, route: '/client' });
  expect(await screen.findByRole('heading', { name: 'Phòng máy 3D' })).toBeInTheDocument();
  page.unmount();
  renderWithProviders(<ClientPage />, { user: member, route: '/client?station=VIP-17' });
  expect(await screen.findByRole('heading', { name: 'Máy VIP-17' })).toBeInTheDocument();
  await waitFor(() => expect(localStorage.getItem(STATION_STORAGE_KEY)).toBe('VIP-17'));
});

it('does not silently fall back to saved station when the explicit station URL is invalid', async () => {
  localStorage.setItem(STATION_STORAGE_KEY, 'PC-03');
  const { calls } = stubFetch(routes());
  renderWithProviders(<ClientPage />, { user: member, route: '/client?station=%3Cinvalid%3E' });
  expect(await screen.findByRole('heading', { name: 'Phòng máy 3D' })).toBeInTheDocument();
  expect(connectCalls(calls)).toHaveLength(0);
});

it('refuses to treat another station session as the local station and sends no heartbeat to it', async () => {
  const { calls } = stubFetch(routes(playing));
  renderWithProviders(<ClientPage />, { user: member, route: '/client?station=PC-03' });
  expect(await screen.findByRole('heading', { name: 'Tài khoản đang chơi ở VIP-17' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Bắt đầu sử dụng máy' })).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Chào Minh Anh!' })).toBeNull();
  expect(calls.some((call) => call.url.endsWith('/client/heartbeat'))).toBe(false);
  expect(connectCalls(calls)).toHaveLength(0);
});

it('blocks a deleted/busy configured station rather than picking a different free machine', async () => {
  const { calls } = stubFetch(routes());
  renderWithProviders(<ClientPage />, { user: member, route: '/client?station=PC-99' });
  expect(await screen.findByRole('alert')).toHaveTextContent('Máy này chưa có trong hệ thống');
  expect(screen.getByRole('button', { name: 'Bắt đầu sử dụng máy' })).toBeDisabled();
  expect(connectCalls(calls)).toHaveLength(0);
});

it('offers top-up before starting a zero-balance account', async () => {
  const { calls } = stubFetch({
    ...routes(),
    'GET /api/v1/me': () => ({ status: 200, body: { walletBalanceVnd: 0 } }),
  });
  renderWithProviders(<ClientPage />, { user: member, route: '/client?station=VIP-17' });
  expect(
    await screen.findByText('Nạp tiền vào ví để bắt đầu. Sau khi quầy xác nhận, bạn có thể dùng máy.'),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Nạp tiền' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Bắt đầu sử dụng máy' })).toBeDisabled();
  expect(connectCalls(calls)).toHaveLength(0);
});

it('shows the active workstation with remaining time and opens chat only when requested', async () => {
  const { calls } = stubFetch({
    ...routes(playing),
    'GET /api/v1/chat/sessions/session1/messages': () => ({
      status: 200,
      body: {
        items: [],
        hasMore: false,
        conversation: {
          sessionId: 'session1',
          stationCode: 'VIP-17',
          customerName: 'Minh Anh',
          status: 'ACTIVE',
          online: true,
          canSend: true,
        },
      },
    }),
  });
  renderWithProviders(<ClientPage />, { user: member, route: '/client?station=VIP-17' });
  expect(await screen.findByRole('heading', { name: 'Chào Minh Anh!' })).toBeInTheDocument();
  expect(screen.getByText('Ước tính còn chơi được')).toBeInTheDocument();
  expect(screen.getByText('2 giờ 20 phút')).toBeInTheDocument();
  expect(screen.queryByLabelText('Nội dung tin nhắn')).toBeNull();
  expect(calls.some((call) => call.url.includes('/messages'))).toBe(false);
  await userEvent.click(screen.getByRole('button', { name: 'Trò chuyện với quầy' }));
  expect(await screen.findByLabelText('Nội dung tin nhắn')).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Đăng xuất & kết thúc phiên' })).toBeVisible();
});

it('confirms settlement before logout, then preserves this workstation for the next guest', async () => {
  const logout = vi.fn().mockResolvedValue(undefined);
  const { calls } = stubFetch({
    ...routes(playing),
    'POST /api/v1/client/end': () => ({
      status: 200,
      body: { activeSeconds: 3600, totalAmountVnd: 15000, paymentStatus: 'CONFIRMED' },
    }),
  });
  renderWithProviders(<ClientPage />, { user: member, route: '/client?station=VIP-17', auth: { logout } });
  await userEvent.click(await screen.findByRole('button', { name: 'Đăng xuất & kết thúc phiên' }));
  expect(logout).not.toHaveBeenCalled();
  expect(calls.some((call) => call.url.endsWith('/client/end'))).toBe(false);
  await userEvent.click(screen.getByRole('button', { name: 'Kết thúc & thanh toán' }));
  expect(await screen.findByRole('heading', { name: 'Đã kết thúc phiên chơi' })).toBeInTheDocument();
  expect(logout).toHaveBeenCalledTimes(1);
  const request = calls.find((call) => call.url.endsWith('/client/end'))!;
  expect(new Headers(request.init?.headers).get('Idempotency-Key')).toBeTruthy();
  expect(localStorage.getItem(STATION_STORAGE_KEY)).toBe('VIP-17');
});

it('customer home routes into the workstation instead of an administration-style account dashboard', async () => {
  stubFetch(routes());
  renderWithProviders(
    <Routes>
      <Route path="/" element={<DashboardPage />} />
      <Route path="/client" element={<ClientPage />} />
    </Routes>,
    { user: member },
  );
  expect(await screen.findByRole('heading', { name: 'Phòng máy 3D' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'Tài khoản của tôi' })).toBeNull();
});

it.each([ADMIN_USER, STAFF_USER])(
  'shows room selection before the account warning for $role, ignoring the previously remembered PC-10',
  async (user) => {
    localStorage.setItem(STATION_STORAGE_KEY, 'PC-10');
    const login = vi.fn();
    const logout = vi.fn();
    const { calls } = stubFetch(routes());
    renderWithProviders(<ClientPage />, { user, route: '/client', auth: { login, logout } });
    expect(await screen.findByRole('heading', { name: 'Phòng máy 3D' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Máy PC-10' })).toBeNull();
    expect(screen.queryByText(/cửa sổ ẩn danh/)).toBeNull();
    expect(screen.queryByLabelText('Tên đăng nhập')).toBeNull();
    await userEvent.click(await screen.findByRole('button', { name: 'Đi đến máy PC-03' }));
    expect(await screen.findByRole('heading', { name: 'Máy PC-03' })).toBeVisible();
    expect(screen.getByText('Bạn đã chọn PC-03.')).toBeVisible();
    expect(screen.getByText(/cửa sổ ẩn danh/)).toBeVisible();
    expect(login).not.toHaveBeenCalled();
    expect(logout).not.toHaveBeenCalled();
    expect(connectCalls(calls)).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: 'Chọn máy trong phòng 3D' }));
    expect(await screen.findByRole('heading', { name: 'Phòng máy 3D' })).toBeVisible();
  },
);

it('restores only the server-attached active session when the room URL has no selected station', async () => {
  localStorage.setItem(STATION_STORAGE_KEY, 'PC-10');
  stubFetch(routes(playing));
  renderWithProviders(<ClientPage />, { user: member, route: '/client' });
  expect(await screen.findByRole('heading', { name: 'Chào Minh Anh!' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Phòng máy 3D' })).toBeNull();
  expect(screen.queryByText('Tài khoản đang chơi ở VIP-17')).toBeNull();
  expect(localStorage.getItem(STATION_STORAGE_KEY)).toBe('VIP-17');
});

it('keeps staff separate at a selected station and switches accounts only after an explicit logout action', async () => {
  const logout = vi.fn().mockResolvedValue(undefined);
  const { calls } = stubFetch({});
  renderWithProviders(<ClientPage />, { user: STAFF_USER, route: '/client?station=PC-03', auth: { logout } });
  expect(screen.getByText(/cửa sổ ẩn danh/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Đăng nhập vào máy' })).toBeNull();
  expect(calls).toHaveLength(0);
  expect(logout).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Đăng xuất quản lý để đăng nhập khách' }));
  await waitFor(() => expect(logout).toHaveBeenCalledTimes(1));
});
