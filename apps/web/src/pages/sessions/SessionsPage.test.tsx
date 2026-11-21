import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import { SessionsPage } from './SessionsPage';

describe('SessionsPage', () => {
  it('Review F3: khoản chờ hiển thị máy + khách, hộp xác nhận nêu rõ đang thu cho ai', async () => {
    stubFetch({
      'GET /api/v1/gaming-sessions': () => ({ status: 200, body: { items: [], total: 0, page: 1 } }),
      'GET /api/v1/payments': () => ({
        status: 200,
        body: {
          items: [
            { id: 'p1', sessionId: 's1', customerId: null, method: 'DEFERRED', status: 'PENDING', amountVnd: 15000, confirmedAt: null, createdAt: '2026-11-22T03:00:00Z', stationCode: 'PC-03', customerName: null },
            { id: 'p2', sessionId: 's2', customerId: 'c', method: 'DEFERRED', status: 'PENDING', amountVnd: 15000, confirmedAt: null, createdAt: '2026-11-22T03:00:00Z', stationCode: 'PC-07', customerName: 'Khách demo 05' },
          ],
          total: 2,
          page: 1,
        },
      }),
    });
    renderWithProviders(<SessionsPage />, { user: STAFF_USER });
    const row = (await screen.findByRole('cell', { name: 'PC-07' })).closest('tr')!;
    expect(row).toHaveTextContent('Khách demo 05');
    expect(screen.getByRole('cell', { name: 'PC-03' }).closest('tr')).toHaveTextContent('Khách vãng lai');
    await userEvent.click(within(row).getByRole('button', { name: 'Xác nhận đã thu' }));
    expect(screen.getByRole('dialog')).toHaveTextContent('PC-07 · Khách demo 05');
  });
});
