import { screen } from '@testing-library/react';
import { ADMIN_USER, renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import { PricingPage } from './PricingPage';

const routes = {
  'GET /api/v1/zones': () => ({ status: 200, body: [{ id: 'z1', code: 'STD', name: 'Gaming thường' }] }),
  'GET /api/v1/pricing-rules': () => ({
    status: 200,
    body: [{ id: 'r1', zoneId: 'z1', pricePerHourVnd: 10000, startsAt: '2026-01-01T00:00:00Z', endsAt: null, createdBy: 'seed', createdAt: '2026-01-01T00:00:00Z' }],
  }),
};

describe('PricingPage', () => {
  it('Staff xem bảng giá nhưng không có nút "Đổi giá"', async () => {
    stubFetch(routes);
    renderWithProviders(<PricingPage />, { user: STAFF_USER });
    expect(await screen.findByText('10.000 ₫/giờ')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Đổi giá' })).toBeNull();
  });

  it('Admin có nút "Đổi giá"', async () => {
    stubFetch(routes);
    renderWithProviders(<PricingPage />, { user: ADMIN_USER });
    expect(await screen.findByRole('button', { name: 'Đổi giá' })).toBeInTheDocument();
  });
});
