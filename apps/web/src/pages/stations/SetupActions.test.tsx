import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import { SetupActions } from './SetupActions';

it('creates a room with a normalized code', async () => {
  document.cookie = 'cg_csrf=t; path=/';
  const { calls } = stubFetch({
    'GET /api/v1/zones': () => ({ status: 200, body: [] }),
    'GET /api/v1/stations': () => ({ status: 200, body: [] }),
    'POST /api/v1/zones': () => ({ status: 201, body: { id: 'new' } }),
  });
  renderWithProviders(<SetupActions />);
  await userEvent.click(screen.getByRole('button', { name: 'Thêm phòng/khu' }));
  await userEvent.type(screen.getByLabelText('Mã phòng/khu'), 'tang-2');
  await userEvent.type(screen.getByLabelText('Tên phòng/khu'), 'Phòng tầng 2');
  await userEvent.click(screen.getByRole('button', { name: 'Tạo phòng/khu' }));
  await waitFor(() => expect(calls.some((c) => c.init?.method === 'POST')).toBe(true));
  expect(JSON.parse(calls.find((c) => c.init?.method === 'POST')!.init!.body as string)).toEqual({
    code: 'TANG-2',
    name: 'Phòng tầng 2',
  });
});

it('continues machine numbering and submits a batch for the chosen room', async () => {
  document.cookie = 'cg_csrf=t; path=/';
  const { calls } = stubFetch({
    'GET /api/v1/zones': () => ({ status: 200, body: [{ id: 'z2', code: 'NEW', name: 'Phòng mới' }] }),
    'GET /api/v1/stations': () => ({ status: 200, body: [{ code: 'PC-37' }] }),
    'POST /api/v1/stations/bulk': () => ({ status: 201, body: [] }),
  });
  renderWithProviders(<SetupActions zoneId="z2" />);
  await userEvent.click(screen.getByRole('button', { name: 'Thêm hàng loạt máy' }));
  await waitFor(() => expect(screen.getByLabelText('Số bắt đầu')).toHaveValue(38));
  await userEvent.click(screen.getByRole('button', { name: 'Tạo máy và ghế' }));
  await waitFor(() => expect(calls.some((c) => c.init?.method === 'POST')).toBe(true));
  expect(JSON.parse(calls.find((c) => c.init?.method === 'POST')!.init!.body as string)).toEqual({
    zoneId: 'z2',
    prefix: 'PC',
    startNumber: 38,
    count: 10,
  });
});

it('staff cannot create rooms or machines', () => {
  renderWithProviders(<SetupActions />, { user: STAFF_USER });
  expect(screen.queryByRole('button')).toBeNull();
});
