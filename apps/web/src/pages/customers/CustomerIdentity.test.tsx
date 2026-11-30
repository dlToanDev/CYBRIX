import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Customer } from '../../api/types';
import { renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import { CreateCustomerDialog } from './CustomerDialogs';
import { CustomerIdentityDialog } from './CustomerIdentityDialog';

const guest: Customer = {
  id: 'c1',
  displayName: 'Khách demo',
  phone: null,
  citizenIdMasked: '••••••••1234',
  isSimulated: true,
  hasPortalAccount: false,
  walletId: 'w1',
  walletBalanceVnd: 0,
  createdAt: '2026-11-23T00:00:00Z',
};
beforeEach(() => {
  document.cookie = 'cg_csrf=t; path=/';
});

it('requires a 12-digit CCCD before creating a member account', async () => {
  const { calls } = stubFetch({});
  renderWithProviders(<CreateCustomerDialog onClose={() => undefined} />, { user: STAFF_USER });
  await userEvent.type(screen.getByLabelText('Tên khách'), 'Khách mới');
  await userEvent.type(screen.getByLabelText('Tên đăng nhập khách'), 'member_cccd');
  await userEvent.click(screen.getByRole('button', { name: 'Tạo và cấp tài khoản' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Cần nhập CCCD');
  await userEvent.type(screen.getByLabelText('CCCD (bắt buộc)'), '00000000123');
  await userEvent.click(screen.getByRole('button', { name: 'Tạo và cấp tài khoản' }));
  expect(screen.getByRole('alert')).toHaveTextContent('CCCD phải gồm đúng 12 chữ số');
  expect(calls).toHaveLength(0);
});

it('loads a hidden full CCCD only in the edit dialog and preserves leading zeroes when saving', async () => {
  const onClose = vi.fn();
  const { calls } = stubFetch({
    'GET /api/v1/customers/c1/identity': () => ({ status: 200, body: { citizenId: '000000001234' } }),
    'PATCH /api/v1/customers/c1': () => ({
      status: 200,
      body: { ...guest, citizenIdMasked: '••••••••5678' },
    }),
  });
  renderWithProviders(<CustomerIdentityDialog customer={guest} onClose={onClose} />, { user: STAFF_USER });
  await waitFor(() => expect(screen.getByLabelText('CCCD')).toHaveValue('000000001234'));
  expect(screen.getByLabelText('CCCD')).toHaveAttribute('type', 'password');
  await userEvent.click(screen.getByRole('button', { name: 'Hiện CCCD' }));
  expect(screen.getByLabelText('CCCD')).toHaveAttribute('type', 'text');
  await userEvent.clear(screen.getByLabelText('CCCD'));
  await userEvent.type(screen.getByLabelText('CCCD'), '000000005678');
  await userEvent.click(screen.getByRole('button', { name: 'Lưu CCCD' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  expect(JSON.parse(calls.find((c) => c.init?.method === 'PATCH')!.init!.body as string)).toEqual({
    citizenId: '000000005678',
  });
});

it('allows clearing a walk-in CCCD using null and preserves the form on a duplicate-ID error', async () => {
  let attempts = 0;
  const onClose = vi.fn();
  const { calls } = stubFetch({
    'GET /api/v1/customers/c1/identity': () => ({ status: 200, body: { citizenId: '000000001234' } }),
    'PATCH /api/v1/customers/c1': () =>
      ++attempts === 1
        ? {
            status: 409,
            body: {
              error: {
                code: 'CITIZEN_ID_EXISTS',
                message: 'CCCD đã được dùng cho khách khác',
                requestId: 'r',
              },
            },
          }
        : { status: 200, body: { ...guest, citizenIdMasked: null } },
  });
  renderWithProviders(<CustomerIdentityDialog customer={guest} onClose={onClose} />, { user: STAFF_USER });
  await waitFor(() => expect(screen.getByLabelText('CCCD')).toHaveValue('000000001234'));
  await userEvent.clear(screen.getByLabelText('CCCD'));
  await userEvent.type(screen.getByLabelText('CCCD'), '000000005678');
  await userEvent.click(screen.getByRole('button', { name: 'Lưu CCCD' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('CCCD đã được dùng');
  expect(onClose).not.toHaveBeenCalled();
  await userEvent.clear(screen.getByLabelText('CCCD'));
  await userEvent.click(screen.getByRole('button', { name: 'Lưu CCCD' }));
  await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  const patches = calls.filter((c) => c.init?.method === 'PATCH');
  expect(JSON.parse(patches[1].init!.body as string)).toEqual({ citizenId: null });
});

it('does not allow clearing CCCD for a customer with an issued account', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/customers/c1/identity': () => ({ status: 200, body: { citizenId: '000000001234' } }),
  });
  renderWithProviders(
    <CustomerIdentityDialog customer={{ ...guest, hasPortalAccount: true }} onClose={() => undefined} />,
    { user: STAFF_USER },
  );
  await waitFor(() => expect(screen.getByLabelText('CCCD')).toHaveValue('000000001234'));
  await userEvent.clear(screen.getByLabelText('CCCD'));
  await userEvent.click(screen.getByRole('button', { name: 'Lưu CCCD' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Khách đã có tài khoản cần có CCCD');
  expect(calls.filter((c) => c.init?.method === 'PATCH')).toHaveLength(0);
});
