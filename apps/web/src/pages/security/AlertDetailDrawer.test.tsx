import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import { AlertDetailDrawer, type SecurityAlert } from './AlertDetailDrawer';

const mockSecurityAlert: SecurityAlert = {
  id: 'al-sec-1',
  alertKey: 'rule:brute_force_login:staff1:1000',
  category: 'SECURITY',
  type: 'brute_force_login',
  severity: 'HIGH',
  status: 'OPEN',
  summary: 'Phát hiện đăng nhập thất bại liên tiếp',
  evidence: {
    events: [
      {
        eventId: 'ev-1',
        eventType: 'AUTH_LOGIN_FAILED',
        occurredAt: '2026-11-22T10:00:00Z',
        severity: 'HIGH',
      },
    ],
  },
  createdAt: '2026-11-22T10:00:00Z',
  updatedAt: '2026-11-22T10:00:00Z',
};

const mockOperationalAlert: SecurityAlert = {
  id: 'al-op-1',
  alertKey: 'rule:seat_occupied_no_session:PC-01:1000',
  category: 'OPERATIONAL',
  type: 'seat_occupied_no_session',
  severity: 'MEDIUM',
  status: 'OPEN',
  summary: 'Phát hiện ngồi không có phiên',
  evidence: {},
  createdAt: '2026-11-22T10:00:00Z',
  updatedAt: '2026-11-22T10:00:00Z',
};

describe('AlertDetailDrawer', () => {
  it('chọn RESOLVED mà note < 10 ký tự → không submit', async () => {
    const { calls } = stubFetch({
      'PATCH /api/v1/security-alerts/al-sec-1': () => ({
        status: 200,
        body: { ...mockSecurityAlert, status: 'RESOLVED' },
      }),
    });

    const onClose = vi.fn();
    renderWithProviders(<AlertDetailDrawer alert={mockSecurityAlert} onClose={onClose} />);

    // Click "Đã giải quyết" to open the resolution modal
    const resolveBtn = screen.getByRole('button', { name: 'Đã giải quyết' });
    await userEvent.click(resolveBtn);

    // Dialog appears with note textarea and "Xác nhận" button
    const dialog = screen.getByRole('dialog', { name: 'Giải quyết cảnh báo' });
    expect(dialog).toBeVisible();
    const submitBtn = screen.getByRole('button', { name: 'Xác nhận' });

    // When empty, submit button is disabled
    expect(submitBtn).toBeDisabled();

    // Type 5 characters
    const textarea = screen.getByLabelText(/Ghi chú xử lý/);
    await userEvent.type(textarea, 'ngắn');
    expect(submitBtn).toBeDisabled();

    // Try clicking anyway (in case disabled attribute is bypassed or form submitted)
    fireEvent.submit(textarea.closest('form')!);
    // No PATCH request should be made
    expect(calls.filter((c) => c.init?.method === 'PATCH')).toHaveLength(0);

    // Type more than 10 characters
    await userEvent.type(textarea, ' đã kiểm tra camera thực tế');
    expect(submitBtn).not.toBeDisabled();

    await userEvent.click(submitBtn);
    expect(calls.filter((c) => c.init?.method === 'PATCH')).toHaveLength(1);
    expect(onClose).toHaveBeenCalled();
  });

  it('Staff mở alert SECURITY → không có nút chuyển trạng thái', async () => {
    // Staff user does not have 'alerts.security.manage'
    renderWithProviders(
      <AlertDetailDrawer alert={mockSecurityAlert} onClose={vi.fn()} />,
      { user: STAFF_USER },
    );

    // Transition buttons must not be present
    expect(screen.queryByRole('button', { name: 'Bắt đầu điều tra' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Đã giải quyết' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Báo động giả' })).toBeNull();

    // Message explaining lack of permission is shown
    expect(
      screen.getByText('Bạn chỉ có quyền xem cảnh báo này, không có quyền chuyển trạng thái.'),
    ).toBeVisible();

    // Disclaimer banner is always displayed
    expect(
      screen.getByText('Cảnh báo là dấu hiệu cần kiểm tra, không phải kết luận gian lận.'),
    ).toBeVisible();
  });

  it('Staff mở alert OPERATIONAL → có nút chuyển trạng thái vì có quyền alerts.operational.manage', async () => {
    renderWithProviders(
      <AlertDetailDrawer alert={mockOperationalAlert} onClose={vi.fn()} />,
      { user: STAFF_USER },
    );

    expect(screen.getByRole('button', { name: 'Bắt đầu điều tra' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Đã giải quyết' })).toBeVisible();
  });
});
