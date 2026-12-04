import { screen } from '@testing-library/react';
import { ADMIN_USER, renderWithProviders, STAFF_USER } from '../test/render';
import { Sidebar } from './Sidebar';

describe('Sidebar', () => {
  it('role STAFF không có mục "Người dùng", "Security", "Camera", "Analytics"', () => {
    renderWithProviders(<Sidebar />, { user: STAFF_USER });
    for (const label of ['Người dùng', 'Security', 'Camera', 'Analytics', 'Biểu đồ thực nghiệm']) {
      expect(screen.queryByRole('link', { name: label })).toBeNull();
    }
  });

  it('role ADMIN có mục "Người dùng"', () => {
    renderWithProviders(<Sidebar />, { user: ADMIN_USER });
    expect(screen.getByRole('link', { name: 'Người dùng' })).toHaveAttribute('href', '/users');
  });

  it('nav có aria-label để hỗ trợ trình đọc màn hình', () => {
    renderWithProviders(<Sidebar />, { user: ADMIN_USER });
    expect(screen.getByRole('navigation', { name: 'Điều hướng chính' })).toBeInTheDocument();
  });
});
