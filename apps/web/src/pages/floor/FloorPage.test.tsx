import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import { FloorPage } from './FloorPage';

const FLOOR = {
  generatedAt: '2026-11-22T03:00:00Z',
  zones: [
    { id: 'z1', code: 'STD', name: 'Gaming thường', stations: [
      { id: 's1', code: 'PC-01', name: 'Máy 01', maintenanceStatus: 'NORMAL', session: null, seat: null },
      { id: 's2', code: 'PC-02', name: 'Máy 02', maintenanceStatus: 'NORMAL', session: { id: 'g2', status: 'ACTIVE', startedAt: '2026-11-22T02:00:00Z', customerId: null, customerName: null, priceSnapshotVnd: 10000, elapsedSeconds: 3600 }, seat: null },
    ] },
    { id: 'z2', code: 'VIP', name: 'VIP', stations: [
      { id: 's21', code: 'PC-21', name: 'Máy 21', maintenanceStatus: 'MAINTENANCE', session: null, seat: null },
    ] },
  ],
};

describe('FloorPage', () => {
  it('API lỗi → ErrorState có nút "Thử lại" gọi refetch', async () => {
    const { fn } = stubFetch({ 'GET /api/v1/floor-plan': () => ({ status: 500, body: { error: { code: 'INTERNAL', message: 'Lỗi hệ thống', requestId: 'req_f' } } }) });
    renderWithProviders(<FloorPage />, { user: STAFF_USER });
    await userEvent.click(await screen.findByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(fn.mock.calls.filter((c) => String(c[0]).includes('floor-plan'))).toHaveLength(2));
  });

  it('lọc theo zone và trạng thái phiên', async () => {
    stubFetch({ 'GET /api/v1/floor-plan': () => ({ status: 200, body: FLOOR }) });
    renderWithProviders(<FloorPage />, { user: STAFF_USER });
    expect(await screen.findByRole('button', { name: /PC-21/ })).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText('Khu'), 'z1');
    expect(screen.queryByRole('button', { name: /PC-21/ })).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText('Trạng thái phiên'), 'ACTIVE');
    expect(screen.getByRole('button', { name: /PC-02/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /PC-01/ })).toBeNull();
  });

  it('click máy → drawer chi tiết với nút theo quyền (Staff: "Mở phiên", "Bảo trì")', async () => {
    stubFetch({ 'GET /api/v1/floor-plan': () => ({ status: 200, body: FLOOR }) });
    renderWithProviders(<FloorPage />, { user: STAFF_USER });
    await userEvent.click(await screen.findByRole('button', { name: /PC-01/ }));
    const drawer = screen.getByRole('dialog', { name: /PC-01/ });
    expect(drawer).toHaveTextContent('Phiên: Trống');
    expect(screen.getByRole('button', { name: 'Mở phiên' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bật bảo trì' })).toBeInTheDocument();
  });

  it('Customer (không có quyền) không thấy nút thao tác', async () => {
    stubFetch({ 'GET /api/v1/floor-plan': () => ({ status: 200, body: FLOOR }) });
    renderWithProviders(<FloorPage />, { user: { ...STAFF_USER, permissions: ['stations.read'] } });
    await userEvent.click(await screen.findByRole('button', { name: /PC-02/ }));
    expect(screen.queryByRole('button', { name: 'Kết thúc phiên' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Bật bảo trì' })).toBeNull();
  });

  it('kết thúc phiên xong (floor-plan làm mới, máy đã trống) → vẫn hiện kết quả thanh toán', async () => {
    document.cookie = 'cg_csrf=t; path=/';
    let ended = false;
    const freeFloor = { ...FLOOR, zones: FLOOR.zones.map((z) => ({ ...z, stations: z.stations.map((st) => ({ ...st, session: null })) })) };
    stubFetch({
      'GET /api/v1/floor-plan': () => ({ status: 200, body: ended ? freeFloor : FLOOR }),
      'GET /api/v1/gaming-sessions/g2/preview-settlement': () => ({ status: 200, body: { sessionId: 'g2', activeSeconds: 3600, priceSnapshotVnd: 10000, estimatedAmountVnd: 10000 } }),
      'POST /api/v1/gaming-sessions/g2/end': () => {
        ended = true;
        return { status: 200, body: { sessionId: 'g2', activeSeconds: 3600, priceSnapshotVnd: 10000, totalAmountVnd: 10000, paymentStatus: 'PENDING', amountDueVnd: 10000, payment: { id: 'p', method: 'DEFERRED', status: 'PENDING', amountVnd: 10000 } } };
      },
    });
    renderWithProviders(<FloorPage />, { user: STAFF_USER });
    await userEvent.click(await screen.findByRole('button', { name: /PC-02/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Kết thúc phiên' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Xác nhận' }));
    expect(await screen.findByRole('dialog', { name: 'Đã kết thúc phiên PC-02' })).toHaveTextContent('Chờ thanh toán');
    await waitFor(() => expect(screen.getByRole('dialog', { name: /PC-02 — Máy 02/ })).toHaveTextContent('Phiên: Trống'));
    expect(screen.getByRole('dialog', { name: 'Đã kết thúc phiên PC-02' })).toBeInTheDocument();
  });
});
