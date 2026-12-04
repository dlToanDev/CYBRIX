import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ADMIN_USER, renderWithProviders, stubFetch } from '../../test/render';
import { AnalyticsPage } from './AnalyticsPage';

const mockOverviewData = {
  kpis: {
    activeSessions: 12,
    loginFailures: 5,
    openAlerts: 3,
    deniedRatio: 0.125,
    seatMismatches: 2,
  },
  eventsByHour: [
    { hour: 0, INFO: 10, LOW: 2, MEDIUM: 1, HIGH: 0, CRITICAL: 0 },
    { hour: 1, INFO: 5, LOW: 0, MEDIUM: 0, HIGH: 0, CRITICAL: 0 },
    { hour: 14, INFO: 40, LOW: 10, MEDIUM: 5, HIGH: 2, CRITICAL: 1 },
  ],
  loginFailureHistogram: [
    { bucket: '0-2', count: 15 },
    { bucket: '3-5', count: 4 },
    { bucket: '6+', count: 1 },
  ],
  topAccounts: [
    { masked: 'a***n', count: 25 },
    { masked: 's***1', count: 18 },
  ],
  alertResolution: {
    medianMinutes: 14,
    p90Minutes: 45,
  },
  isSimulatedIncluded: true,
  totalEvents: 76,
  eventsByDay: [{ day: '2026-11-20', count: 76 }],
  eventsByType: [
    { name: 'AUTH_LOGIN_SUCCESS', count: 40 },
    { name: 'SESSION_STARTED', count: 30 },
    { name: 'AUTH_LOGIN_FAILED', count: 5 },
    { name: 'ACCESS_DENIED', count: 1 },
  ],
  eventsBySeverity: [
    { name: 'INFO', count: 55 },
    { name: 'LOW', count: 12 },
    { name: 'MEDIUM', count: 6 },
    { name: 'HIGH', count: 2 },
    { name: 'CRITICAL', count: 1 },
  ],
  eventsBySource: [
    { name: 'API', count: 60 },
    { name: 'SIMULATED', count: 16 },
  ],
  activityHeatmap: [
    {
      day: '2026-11-20',
      count: 76,
      hours: Array.from({ length: 24 }, (_, hour) =>
        hour === 0 ? 13 : hour === 1 ? 5 : hour === 14 ? 58 : 0,
      ),
    },
  ],
};

describe('AnalyticsPage', () => {
  it('API trả mảng rỗng → EmptyState "Chưa có dữ liệu trong khoảng thời gian này"', async () => {
    stubFetch({
      'GET /api/v1/analytics/overview': () => ({
        status: 200,
        body: [],
      }),
    });

    renderWithProviders(<AnalyticsPage />, { user: ADMIN_USER });
    expect(await screen.findByText('Chưa có dữ liệu trong khoảng thời gian này')).toBeVisible();
  });

  it('API trả object dữ liệu rỗng → EmptyState "Chưa có dữ liệu trong khoảng thời gian này"', async () => {
    stubFetch({
      'GET /api/v1/analytics/overview': () => ({
        status: 200,
        body: {
          kpis: {
            activeSessions: 0,
            loginFailures: 0,
            openAlerts: 0,
            deniedRatio: 0,
            seatMismatches: 0,
          },
          eventsByHour: [],
          loginFailureHistogram: [],
          topAccounts: [],
          alertResolution: { medianMinutes: 0, p90Minutes: 0 },
          isSimulatedIncluded: false,
        },
      }),
    });

    renderWithProviders(<AnalyticsPage />, { user: ADMIN_USER });
    expect(await screen.findByText('Chưa có dữ liệu trong khoảng thời gian này')).toBeVisible();
  });

  it('hiển thị 5 KPI cards và nhãn "Bao gồm dữ liệu mô phỏng"', async () => {
    stubFetch({
      'GET /api/v1/analytics/overview': () => ({
        status: 200,
        body: mockOverviewData,
      }),
    });

    renderWithProviders(<AnalyticsPage />, { user: ADMIN_USER });

    expect(await screen.findByText('Bao gồm dữ liệu mô phỏng')).toBeVisible();

    // Check 5 KPI cards
    expect(within(screen.getByRole('group', { name: 'Phiên đang hoạt động' })).getByText('12')).toBeVisible();

    expect(within(screen.getByRole('group', { name: 'Đăng nhập thất bại' })).getByText('5')).toBeVisible();

    expect(within(screen.getByRole('group', { name: 'Cảnh báo đang mở' })).getByText('3')).toBeVisible();

    expect(within(screen.getByRole('group', { name: 'Tỷ lệ từ chối' })).getByText('12.5%')).toBeVisible();

    expect(within(screen.getByRole('group', { name: 'Bất thường chỗ ngồi' })).getByText('2')).toBeVisible();

    // Check top accounts are masked
    expect(screen.getByText('a***n')).toBeVisible();
    expect(screen.getByText('s***1')).toBeVisible();
  });

  it('chart có nút "Xem dạng bảng" hiển thị đúng số liệu', async () => {
    stubFetch({
      'GET /api/v1/analytics/overview': () => ({
        status: 200,
        body: mockOverviewData,
      }),
    });

    renderWithProviders(<AnalyticsPage />, { user: ADMIN_USER });

    // Find "Xem dạng bảng" buttons
    const tableButtons = await screen.findAllByRole('button', { name: 'Xem dạng bảng' });
    expect(tableButtons.length).toBeGreaterThanOrEqual(1);

    // Click the first "Xem dạng bảng" button (for events by hour)
    await userEvent.click(tableButtons[0]);

    // Table should now be rendered
    const table = screen.getByRole('table', { name: 'Bảng sự kiện theo giờ' });
    expect(table).toBeVisible();

    // Check row for hour 14:00 and its counts (INFO: 40, LOW: 10, MEDIUM: 5, HIGH: 2, CRITICAL: 1, Total: 58)
    expect(within(table).getByText('14:00')).toBeVisible();
    expect(within(table).getByText('40')).toBeVisible();
    expect(within(table).getByText('58')).toBeVisible();

    // Click the second "Xem dạng bảng" button (for login failure histogram)
    await userEvent.click(tableButtons[1]);
    const histTable = screen.getByRole('table', { name: 'Bảng phân bố đăng nhập thất bại' });
    expect(histTable).toBeVisible();
    expect(within(histTable).getByText('0-2')).toBeVisible();
    expect(within(histTable).getByText('15')).toBeVisible();
  });

  it('shows five additional live-database charts and exposes their values as tables', async () => {
    stubFetch({ 'GET /api/v1/analytics/overview': () => ({ status: 200, body: mockOverviewData }) });
    renderWithProviders(<AnalyticsPage />, { user: ADMIN_USER });
    for (const name of [
      'Sự kiện theo ngày',
      'Mức độ của log',
      'Các loại sự kiện',
      'Nguồn phát sinh log',
      'Hoạt động theo ngày và giờ',
    ])
      expect(await screen.findByRole('heading', { name })).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Xem dạng bảng: Sự kiện theo ngày' }));
    expect(
      within(screen.getByRole('table', { name: 'Bảng Sự kiện theo ngày' })).getByRole('row', {
        name: /2026-11-20 76/,
      }),
    ).toBeVisible();
  });

  it('clicking live source and event bars combines their API filters and reset clears them', async () => {
    const { calls } = stubFetch({
      'GET /api/v1/analytics/overview': () => ({ status: 200, body: mockOverviewData }),
    });
    renderWithProviders(<AnalyticsPage />, { user: ADMIN_USER });
    await userEvent.click(await screen.findByRole('button', { name: 'Lọc nguồn SIMULATED' }));
    await userEvent.click(screen.getByRole('button', { name: 'Lọc loại AUTH_LOGIN_FAILED' }));
    await waitFor(() =>
      expect(
        calls.some(
          ({ url }) => url.includes('source=SIMULATED') && url.includes('eventType=AUTH_LOGIN_FAILED'),
        ),
      ).toBe(true),
    );
    await userEvent.click(screen.getByRole('button', { name: 'Đặt lại' }));
    await waitFor(() => expect(calls.at(-1)?.url).toBe('/api/v1/analytics/overview'));
  });

  it('gửi ngày lịch YYYY-MM-DD nguyên vẹn dù trình duyệt ở timezone khác Việt Nam', async () => {
    const prevTz = process.env.TZ;
    process.env.TZ = 'America/Los_Angeles';
    try {
      const { calls } = stubFetch({
        'GET /api/v1/analytics/overview': () => ({
          status: 200,
          body: {
            ...mockOverviewData,
            range: { from: '2026-11-19T17:00:00.000Z', to: '2026-11-20T17:00:00.000Z' },
          },
        }),
      });
      renderWithProviders(<AnalyticsPage />, { user: ADMIN_USER });
      fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-11-20' } });
      fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: '2026-11-20' } });
      await waitFor(() =>
        expect(calls.some((c) => c.url.endsWith('/analytics/overview?from=2026-11-20&to=2026-11-20'))).toBe(
          true,
        ),
      );
      // Khoảng API trả về hiển thị theo giờ VN, cận trên loại trừ.
      expect(await screen.findByText('20/11/2026 00:00')).toBeVisible();
      expect(screen.getByText('21/11/2026 00:00')).toBeVisible();
      expect(screen.getByText('Hiện tại · chỉ lọc theo khu vực')).toBeVisible();
      expect(screen.getByText('Hiện tại · không theo bộ lọc')).toBeVisible();
    } finally {
      process.env.TZ = prevTz;
    }
  });

  it('từ ngày lớn hơn đến ngày hoặc vượt 31 ngày → báo lỗi, không gọi API với khoảng sai', async () => {
    const { calls } = stubFetch({
      'GET /api/v1/analytics/overview': () => ({ status: 200, body: mockOverviewData }),
    });
    renderWithProviders(<AnalyticsPage />, { user: ADMIN_USER });
    fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-11-21' } });
    fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: '2026-11-20' } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Từ ngày phải nhỏ hơn hoặc bằng Đến ngày');
    fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-10-01' } });
    expect(await screen.findByRole('alert')).toHaveTextContent('Khoảng thời gian tối đa là 31 ngày');
    const bad = ['from=2026-11-21&to=2026-11-20', 'from=2026-10-01&to=2026-11-20'];
    expect(calls.some((c) => bad.some((b) => c.url.includes(b)))).toBe(false);
  });

  it('cùng ngày được chọn cho cùng request ở mọi timezone trình duyệt', async () => {
    const prevTz = process.env.TZ;
    const urls: string[] = [];
    try {
      for (const tz of ['Asia/Ho_Chi_Minh', 'UTC', 'America/Los_Angeles', 'Pacific/Kiritimati']) {
        process.env.TZ = tz;
        const { calls } = stubFetch({
          'GET /api/v1/analytics/overview': () => ({ status: 200, body: mockOverviewData }),
        });
        const { unmount } = renderWithProviders(<AnalyticsPage />, { user: ADMIN_USER });
        fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-11-20' } });
        fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: '2026-11-20' } });
        await waitFor(() => expect(calls.some((c) => c.url.includes('to=2026-11-20'))).toBe(true));
        urls.push(calls.filter((c) => c.url.includes('to=2026-11-20')).pop()!.url);
        unmount();
      }
    } finally {
      process.env.TZ = prevTz;
    }
    expect(new Set(urls).size).toBe(1);
    expect(urls[0]).toMatch(/\/analytics\/overview\?from=2026-11-20&to=2026-11-20$/);
  });
});
