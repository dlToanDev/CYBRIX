import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import { CustomerHome } from './CustomerHome';

it('a member sees their own wallet and history without requesting management data', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/me': () => ({
      status: 200,
      body: {
        user: { id: 'u1', username: 'member_one', role: 'CUSTOMER' },
        customer: { id: 'c1', displayName: 'Khách của quầy', phone: null },
        walletBalanceVnd: 50000,
      },
    }),
    'GET /api/v1/me/transactions': () => ({
      status: 200,
      body: {
        items: [{ id: 't1', type: 'TOP_UP', amountVnd: 50000, createdAt: '2026-11-23T00:00:00Z' }],
        total: 1,
        page: 1,
      },
    }),
    'GET /api/v1/me/sessions': () => ({ status: 200, body: { items: [], total: 0, page: 1 } }),
  });
  renderWithProviders(<CustomerHome />, {
    user: { ...STAFF_USER, role: 'CUSTOMER', username: 'member_one', permissions: ['self.read'] },
  });
  expect(await screen.findByRole('heading', { name: 'Tài khoản của tôi' })).toBeInTheDocument();
  expect(screen.getByText('50.000 ₫')).toBeInTheDocument();
  expect(screen.getByText('member_one')).toBeInTheDocument();
  expect(await screen.findByRole('cell', { name: 'Nạp tiền' })).toBeInTheDocument();
  await waitFor(() => expect(calls).toHaveLength(3));
  expect(calls.every((c) => c.url.startsWith('/api/v1/me'))).toBe(true);
  expect(screen.queryByRole('button', { name: 'Thêm khách' })).toBeNull();
  expect(screen.getByRole('link', { name: 'Đổi mật khẩu' })).toHaveAttribute('href', '/account');
});
