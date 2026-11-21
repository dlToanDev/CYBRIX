import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '../../api/client';
import { renderWithProviders } from '../../test/render';
import { LoginPage } from './LoginPage';

describe('LoginPage', () => {
  it('submit rỗng → hiện "Vui lòng nhập tên đăng nhập" và không gọi API', async () => {
    const login = vi.fn();
    renderWithProviders(<LoginPage />, { user: null, auth: { login } });
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(screen.getByText('Vui lòng nhập tên đăng nhập')).toBeInTheDocument();
    expect(screen.getByText('Vui lòng nhập mật khẩu')).toBeInTheDocument();
    expect(login).not.toHaveBeenCalled();
  });

  it('API 401 → hiện message chung, không tiết lộ user tồn tại', async () => {
    const login = vi.fn().mockRejectedValue(new ApiError(401, 'UNAUTHENTICATED', 'Tên đăng nhập hoặc mật khẩu không đúng', 'r1'));
    renderWithProviders(<LoginPage />, { user: null, auth: { login } });
    await userEvent.type(screen.getByLabelText('Tên đăng nhập'), 'ghost');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'wrong-pass');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Tên đăng nhập hoặc mật khẩu không đúng');
    expect(login).toHaveBeenCalledWith('ghost', 'wrong-pass');
  });

  it('API 429 → báo thử lại sau', async () => {
    const login = vi.fn().mockRejectedValue(new ApiError(429, 'RATE_LIMITED', 'x', 'r2'));
    renderWithProviders(<LoginPage />, { user: null, auth: { login } });
    await userEvent.type(screen.getByLabelText('Tên đăng nhập'), 'admin');
    await userEvent.type(screen.getByLabelText('Mật khẩu'), 'whatever');
    await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Bạn thử quá nhiều lần, vui lòng thử lại sau ít phút');
  });

  it('ô mật khẩu có type=password và autocomplete', () => {
    renderWithProviders(<LoginPage />, { user: null });
    const pw = screen.getByLabelText('Mật khẩu');
    expect(pw).toHaveAttribute('type', 'password');
    expect(pw).toHaveAttribute('autocomplete', 'current-password');
  });
});
