import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import { CustomersPage } from './CustomersPage';

const PASSWORD = 'Welcome!23456';
const guest = {
  id: 'c1',
  displayName: 'Khách tại quầy',
  phone: null,
  citizenIdMasked: '••••••••1234',
  isSimulated: false,
  hasPortalAccount: false,
  account: null,
  walletId: 'w1',
  walletBalanceVnd: 40000,
  createdAt: '2026-11-23T00:00:00Z',
};
const list = () => ({ status: 200, body: { items: [guest], page: 1, total: 1 } });

beforeEach(() => {
  document.cookie = 'cg_csrf=t; path=/';
});

it('staff can create and hand over a linked customer account without an administrative role selector', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/customers': list,
    'POST /api/v1/customers': () => ({
      status: 201,
      body: {
        ...guest,
        displayName: 'Khách mới',
        account: { username: 'new_member', status: 'ACTIVE' },
        hasPortalAccount: true,
      },
    }),
  });
  renderWithProviders(<CustomersPage />, { user: STAFF_USER });
  await userEvent.click(screen.getByRole('button', { name: 'Thêm khách' }));
  expect(screen.getByRole('checkbox', { name: 'Tạo tài khoản chơi cho khách' })).toBeChecked();
  expect(screen.queryByLabelText('Vai trò')).toBeNull();
  await userEvent.type(screen.getByLabelText('Tên khách'), 'Khách mới');
  await userEvent.type(screen.getByLabelText('CCCD (bắt buộc)'), '000004001234');
  await userEvent.type(screen.getByLabelText('Tên đăng nhập khách'), 'NEW_MEMBER');
  await userEvent.clear(screen.getByLabelText('Mật khẩu ban đầu'));
  await userEvent.type(screen.getByLabelText('Mật khẩu ban đầu'), PASSWORD);
  await userEvent.click(screen.getByRole('button', { name: 'Tạo và cấp tài khoản' }));
  const handover = await screen.findByRole('dialog', { name: 'Bàn giao tài khoản khách' });
  expect(within(handover).getByTestId('issued-username')).toHaveTextContent('new_member');
  expect(within(handover).getByTestId('issued-password')).toHaveTextContent(PASSWORD);
  const post = calls.find((c) => c.init?.method === 'POST')!;
  expect(JSON.parse(post.init!.body as string)).toEqual({
    displayName: 'Khách mới',
    citizenId: '000004001234',
    account: { username: 'new_member', password: PASSWORD },
  });
  await userEvent.click(screen.getByRole('button', { name: 'Đã bàn giao' }));
  expect(screen.queryByTestId('issued-password')).toBeNull();
});

it('can create a walk-in profile without sending generated login credentials', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/customers': list,
    'POST /api/v1/customers': () => ({ status: 201, body: guest }),
  });
  renderWithProviders(<CustomersPage />, { user: STAFF_USER });
  await userEvent.click(screen.getByRole('button', { name: 'Thêm khách' }));
  await userEvent.type(screen.getByLabelText('Tên khách'), 'Khách vãng lai');
  await userEvent.click(screen.getByRole('checkbox', { name: 'Tạo tài khoản chơi cho khách' }));
  expect(screen.queryByLabelText('Tên đăng nhập khách')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Tạo' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const post = calls.find((c) => c.init?.method === 'POST')!;
  expect(JSON.parse(post.init!.body as string)).toEqual({ displayName: 'Khách vãng lai' });
});

it('issues an account for the selected existing profile and displays its wallet unchanged', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/customers': list,
    'POST /api/v1/customers/c1/account': () => ({
      status: 201,
      body: { ...guest, hasPortalAccount: true, account: { username: 'existing_member', status: 'ACTIVE' } },
    }),
  });
  renderWithProviders(<CustomersPage />, { user: STAFF_USER });
  await userEvent.click(await screen.findByRole('button', { name: 'Cấp tài khoản' }));
  expect(screen.getByRole('dialog')).toHaveTextContent('Khách tại quầy');
  await userEvent.type(screen.getByLabelText('Tên đăng nhập khách'), 'existing_member');
  await userEvent.clear(screen.getByLabelText('Mật khẩu ban đầu'));
  await userEvent.type(screen.getByLabelText('Mật khẩu ban đầu'), PASSWORD);
  await userEvent.click(
    within(screen.getByRole('dialog', { name: 'Cấp tài khoản khách' })).getByRole('button', {
      name: 'Cấp tài khoản',
    }),
  );
  expect(await screen.findByRole('dialog', { name: 'Bàn giao tài khoản khách' })).toHaveTextContent(
    'existing_member',
  );
  const post = calls.find((c) => c.init?.method === 'POST')!;
  expect(post.url).toBe('/api/v1/customers/c1/account');
  expect(JSON.parse(post.init!.body as string)).toEqual({ username: 'existing_member', password: PASSWORD });
});

it('keeps a duplicate-name error in the form and does not display handover success', async () => {
  stubFetch({
    'GET /api/v1/customers': list,
    'POST /api/v1/customers/c1/account': () => ({
      status: 409,
      body: { error: { code: 'CONFLICT', message: 'Tên đăng nhập đã tồn tại', requestId: 'r' } },
    }),
  });
  renderWithProviders(<CustomersPage />, { user: STAFF_USER });
  await userEvent.click(await screen.findByRole('button', { name: 'Cấp tài khoản' }));
  await userEvent.type(screen.getByLabelText('Tên đăng nhập khách'), 'duplicate_member');
  await userEvent.click(
    within(screen.getByRole('dialog', { name: 'Cấp tài khoản khách' })).getByRole('button', {
      name: 'Cấp tài khoản',
    }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('Tên đăng nhập đã tồn tại');
  expect(screen.queryByRole('dialog', { name: 'Bàn giao tài khoản khách' })).toBeNull();
  expect(screen.getByLabelText('Tên đăng nhập khách')).toHaveValue('duplicate_member');
});

it('does not show account provisioning for an already linked member or a read-only viewer', async () => {
  stubFetch({
    'GET /api/v1/customers': () => ({
      status: 200,
      body: {
        items: [{ ...guest, hasPortalAccount: true, account: { username: 'has_account', status: 'ACTIVE' } }],
        page: 1,
        total: 1,
      },
    }),
  });
  renderWithProviders(<CustomersPage />, { user: { ...STAFF_USER, permissions: ['customers.read'] } });
  expect(await screen.findByText('has_account')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Cấp tài khoản' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Thêm khách' })).toBeNull();
});
