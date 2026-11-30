import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Customer } from '../../api/types';
import { renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import { CustomerDetailsDrawer } from './CustomerDetailsDrawer';

const customer: Customer = {
  id: 'c1',
  displayName: 'Khách tại quầy',
  phone: '0901234567',
  citizenIdMasked: '••••••••1234',
  isSimulated: true,
  hasPortalAccount: true,
  account: { username: 'member_one', status: 'ACTIVE' },
  walletId: 'w1',
  walletBalanceVnd: 50000,
  createdAt: '2026-11-23T00:00:00Z',
};
const info = {
  username: 'member_one',
  status: 'ACTIVE',
  createdAt: '2026-11-23T00:00:00Z',
  passwordChangedAt: null,
  lockedUntil: null,
  failedLoginCount: 0,
  lastLoginAt: '2026-11-23T01:00:00Z',
  activeLoginSessions: 1,
};
function routes() {
  return {
    'GET /api/v1/customers/c1': () => ({ status: 200, body: customer }),
    'GET /api/v1/customers/c1/account': () => ({ status: 200, body: { account: info } }),
    'GET /api/v1/transactions': () => ({
      status: 200,
      body: {
        items: [
          {
            id: 't1',
            type: 'TOP_UP',
            amountVnd: 50000,
            balanceAfterVnd: 50000,
            createdAt: '2026-11-23T00:30:00Z',
          },
        ],
        total: 6,
        page: 1,
      },
    }),
    'GET /api/v1/gaming-sessions': () => ({
      status: 200,
      body: {
        items: [
          {
            id: 'g1',
            station: { code: 'PC-01' },
            status: 'ACTIVE',
            startedAt: '2026-11-23T01:00:00Z',
            totalAmountVnd: null,
          },
        ],
        total: 1,
        page: 1,
      },
    }),
  };
}
beforeEach(() => {
  document.cookie = 'cg_csrf=t; path=/';
});

it('shows the selected customer account, wallet and scoped histories with pagination', async () => {
  const { calls } = stubFetch(routes());
  renderWithProviders(<CustomerDetailsDrawer customer={customer} onClose={() => undefined} />, {
    user: STAFF_USER,
  });
  const drawer = screen.getByRole('dialog', { name: 'Chi tiết khách hàng' });
  expect(await within(drawer).findByText('Tên đăng nhập')).toBeInTheDocument();
  expect(within(drawer).getByText('Phiên đăng nhập còn hạn')).toBeInTheDocument();
  expect(await screen.findByRole('table', { name: 'Giao dịch của khách' })).toHaveTextContent('Nạp tiền');
  expect(await screen.findByRole('table', { name: 'Phiên chơi của khách' })).toHaveTextContent('PC-01');
  await userEvent.click(screen.getByRole('button', { name: 'Trang giao dịch sau' }));
  await waitFor(() =>
    expect(calls.some((c) => c.url.includes('/transactions?customerId=c1&limit=5&page=2'))).toBe(true),
  );
  expect(
    calls
      .filter((c) => /transactions|gaming-sessions/.test(c.url))
      .every((c) => c.url.includes('customerId=c1')),
  ).toBe(true);
  expect(calls.some((c) => c.url.includes('/identity'))).toBe(false);
});

it('requires matching passwords, resets the selected account and keeps details open for handover', async () => {
  const { calls } = stubFetch({
    ...routes(),
    'POST /api/v1/customers/c1/account/reset-password': () => ({
      status: 200,
      body: { username: 'member_one', status: 'ACTIVE' },
    }),
  });
  renderWithProviders(<CustomerDetailsDrawer customer={customer} onClose={() => undefined} />, {
    user: STAFF_USER,
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Đặt lại mật khẩu' }));
  const form = screen.getByRole('dialog', { name: 'Đặt lại mật khẩu khách' });
  await userEvent.clear(within(form).getByLabelText('Mật khẩu mới'));
  await userEvent.type(within(form).getByLabelText('Mật khẩu mới'), 'Fresh-pass-123');
  await userEvent.click(within(form).getByRole('button', { name: 'Đặt lại mật khẩu' }));
  expect(within(form).getByRole('alert')).toHaveTextContent('Hai mật khẩu không khớp');
  expect(calls.filter((c) => c.init?.method === 'POST')).toHaveLength(0);
  await userEvent.clear(within(form).getByLabelText('Nhập lại mật khẩu mới'));
  await userEvent.type(within(form).getByLabelText('Nhập lại mật khẩu mới'), 'Fresh-pass-123');
  await userEvent.click(within(form).getByRole('button', { name: 'Đặt lại mật khẩu' }));
  const receipt = await screen.findByRole('dialog', { name: 'Bàn giao mật khẩu mới' });
  expect(within(receipt).getByTestId('issued-password')).toHaveTextContent('Fresh-pass-123');
  expect(JSON.parse(calls.find((c) => c.init?.method === 'POST')!.init!.body as string)).toEqual({
    newPassword: 'Fresh-pass-123',
  });
  await userEvent.click(within(receipt).getByRole('button', { name: 'Đã bàn giao' }));
  expect(screen.queryByTestId('issued-password')).toBeNull();
  expect(screen.getByRole('dialog', { name: 'Chi tiết khách hàng' })).toBeInTheDocument();
});

it('asks for the selected account before locking and reflects lock/unlock results', async () => {
  let locked = false;
  const { calls } = stubFetch({
    ...routes(),
    'GET /api/v1/customers/c1/account': () => ({
      status: 200,
      body: { account: { ...info, status: locked ? 'LOCKED' : 'ACTIVE' } },
    }),
    'POST /api/v1/customers/c1/account/lock': () => {
      locked = true;
      return { status: 200, body: { username: 'member_one', status: 'LOCKED' } };
    },
    'POST /api/v1/customers/c1/account/unlock': () => {
      locked = false;
      return { status: 200, body: { username: 'member_one', status: 'ACTIVE' } };
    },
  });
  renderWithProviders(<CustomerDetailsDrawer customer={customer} onClose={() => undefined} />, {
    user: STAFF_USER,
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Khóa tài khoản' }));
  const confirmation = screen.getByRole('dialog', { name: 'Khóa tài khoản khách' });
  expect(confirmation).toHaveTextContent('member_one');
  await userEvent.click(within(confirmation).getByRole('button', { name: 'Hủy' }));
  expect(calls.filter((c) => c.init?.method === 'POST')).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Khóa tài khoản' }));
  await userEvent.click(
    within(screen.getByRole('dialog', { name: 'Khóa tài khoản khách' })).getByRole('button', {
      name: 'Xác nhận khóa',
    }),
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Mở khóa tài khoản' }));
  await userEvent.click(
    within(screen.getByRole('dialog', { name: 'Mở khóa tài khoản khách' })).getByRole('button', {
      name: 'Xác nhận mở khóa',
    }),
  );
  expect(await screen.findByRole('button', { name: 'Khóa tài khoản' })).toBeInTheDocument();
  expect(calls.filter((c) => c.init?.method === 'POST').map((c) => c.url)).toEqual([
    '/api/v1/customers/c1/account/lock',
    '/api/v1/customers/c1/account/unlock',
  ]);
});

it('a read-only customer viewer cannot reset/lock or fetch financial histories without permission', async () => {
  const { calls } = stubFetch(routes());
  renderWithProviders(<CustomerDetailsDrawer customer={customer} onClose={() => undefined} />, {
    user: { ...STAFF_USER, permissions: ['customers.read'] },
  });
  expect(await screen.findByText('Tên đăng nhập')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Đặt lại mật khẩu' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Khóa tài khoản' })).toBeNull();
  expect(calls.some((c) => /transactions|gaming-sessions/.test(c.url))).toBe(false);
});
