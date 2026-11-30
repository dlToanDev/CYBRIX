import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, stubFetch } from '../../test/render';
import { OrdersPage } from './OrdersPage';

it('opens pending orders for the exact machine selected on the floor and lets staff remove that filter', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/orders': () => ({ status: 200, body: { items: [], total: 0 } }),
  });
  renderWithProviders(<OrdersPage />, { route: '/orders?stationId=machine12&station=PC-12&status=PENDING' });
  expect(await screen.findByText('Chưa có đơn phù hợp')).toBeVisible();
  expect(screen.getByLabelText('Trạng thái đơn')).toHaveValue('PENDING');
  expect(screen.getByRole('button', { name: 'Bỏ lọc máy' })).toHaveTextContent('PC-12');
  const first = new URL(calls[0].url, 'http://localhost');
  expect(first.searchParams.get('stationId')).toBe('machine12');
  expect(first.searchParams.get('status')).toBe('PENDING');
  await userEvent.click(screen.getByRole('button', { name: 'Bỏ lọc máy' }));
  await waitFor(() => expect(calls).toHaveLength(2));
  expect(new URL(calls[1].url, 'http://localhost').searchParams.has('stationId')).toBe(false);
});
