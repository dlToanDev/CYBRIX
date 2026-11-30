import { fireEvent, screen, waitFor } from '@testing-library/react';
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
    expect(
      await screen.findByText('Chưa có dữ liệu trong khoảng thời gian này'),
    ).toBeVisible();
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
    expect(
      await screen.findByText('Chưa có dữ liệu trong khoảng thời gian này'),
    ).toBeVisible();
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
    expect(screen.getByText('Phiên đang hoạt động')).toBeVisible();
    expect(screen.getByText('12')).toBeVisible();

    expect(screen.getByText('Đăng nhập thất bại')).toBeVisible();
    expect(screen.getByText('5')).toBeVisible();

    expect(screen.getByText('Cảnh báo đang mở')).toBeVisible();
    expect(screen.getByText('3')).toBeVisible();

    expect(screen.getByText('Tỷ lệ từ chối')).toBeVisible();
    expect(screen.getByText('12.5%')).toBeVisible();

    expect(screen.getByText('Bất thường chỗ ngồi')).toBeVisible();
    expect(screen.getByText('2')).toBeVisible();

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
    expect(screen.getByText('14:00')).toBeVisible();
    expect(screen.getByText('40')).toBeVisible();
    expect(screen.getByText('58')).toBeVisible();

    // Click the second "Xem dạng bảng" button (for login failure histogram)
    await userEvent.click(tableButtons[1]);
    const histTable = screen.getByRole('table', { name: 'Bảng phân bố đăng nhập thất bại' });
    expect(histTable).toBeVisible();
    expect(screen.getByText('0-2')).toBeVisible();
    expect(screen.getByText('15')).toBeVisible();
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
        expect(calls.some((c) => c.url.endsWith('/analytics/overview?from=2026-11-20&to=2026-11-20'))).toBe(true),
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
