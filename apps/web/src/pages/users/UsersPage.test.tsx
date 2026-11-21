import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, stubFetch } from '../../test/render';
import { UsersPage } from './UsersPage';

const USERS = {
  items: [
    { id: 'u1', username: 'admin', email: null, role: 'ADMIN', status: 'ACTIVE', createdAt: '2026-11-22T00:00:00Z' },
    { id: 'u2', username: 'staff1', email: null, role: 'STAFF', status: 'ACTIVE', createdAt: '2026-11-22T00:00:00Z' },
  ],
  total: 2,
  page: 1,
};

describe('UsersPage', () => {
  it('loading rồi hiển thị bảng tài khoản', async () => {
    stubFetch({ 'GET /api/v1/users': () => ({ status: 200, body: USERS }) });
    renderWithProviders(<UsersPage />);
    expect(screen.getByText('Đang tải…')).toBeInTheDocument();
    expect(await screen.findByRole('cell', { name: 'staff1' })).toBeInTheDocument();
  });

  it('danh sách rỗng → EmptyState', async () => {
    stubFetch({ 'GET /api/v1/users': () => ({ status: 200, body: { items: [], total: 0, page: 1 } }) });
    renderWithProviders(<UsersPage />);
    expect(await screen.findByText('Chưa có tài khoản nào')).toBeInTheDocument();
  });

  it('lỗi API → ErrorState có nút "Thử lại" và requestId', async () => {
    const { fn } = stubFetch({
      'GET /api/v1/users': () => ({ status: 500, body: { error: { code: 'INTERNAL', message: 'Lỗi hệ thống', requestId: 'req_x' } } }),
    });
    renderWithProviders(<UsersPage />);
    expect(await screen.findByText(/Lỗi hệ thống/)).toBeInTheDocument();
    expect(screen.getByText(/req_x/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(fn).toHaveBeenCalledTimes(2));
  });

  it('khóa tài khoản phải qua ConfirmDialog; hủy thì không gọi API', async () => {
    const { calls } = stubFetch({
      'GET /api/v1/users': () => ({ status: 200, body: USERS }),
      'POST /api/v1/users/u2/lock': () => ({ status: 200, body: { ...USERS.items[1], status: 'LOCKED' } }),
    });
    renderWithProviders(<UsersPage />);
    const row = (await screen.findByRole('cell', { name: 'staff1' })).closest('tr')!;
    await userEvent.click(within(row).getByRole('button', { name: 'Khóa' }));
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('staff1');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Hủy' }));
    expect(calls.some((c) => c.url.endsWith('/lock'))).toBe(false);

    await userEvent.click(within(row).getByRole('button', { name: 'Khóa' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Xác nhận' }));
    await waitFor(() => expect(calls.some((c) => c.url.endsWith('/users/u2/lock') && c.init?.method === 'POST')).toBe(true));
  });

  it('không có nút Khóa cho chính mình', async () => {
    stubFetch({ 'GET /api/v1/users': () => ({ status: 200, body: { ...USERS, items: [{ ...USERS.items[0], id: 'u-admin' }] } }) });
    renderWithProviders(<UsersPage />);
    const row = (await screen.findByRole('cell', { name: 'admin' })).closest('tr')!;
    expect(within(row).queryByRole('button', { name: 'Khóa' })).toBeNull();
  });

  it('tạo tài khoản: mật khẩu < 10 ký tự → báo lỗi, không gọi API', async () => {
    const { calls } = stubFetch({ 'GET /api/v1/users': () => ({ status: 200, body: USERS }) });
    renderWithProviders(<UsersPage />);
    await screen.findByRole('cell', { name: 'staff1' });
    await userEvent.click(screen.getByRole('button', { name: 'Tạo tài khoản' }));
    const dialog = screen.getByRole('dialog');
    await userEvent.type(within(dialog).getByLabelText('Tên đăng nhập'), 'newstaff');
    await userEvent.type(within(dialog).getByLabelText('Mật khẩu'), 'short');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Tạo' }));
    expect(within(dialog).getByText('Mật khẩu tối thiểu 10 ký tự')).toBeInTheDocument();
    expect(calls.filter((c) => c.init?.method === 'POST')).toHaveLength(0);
  });
});
