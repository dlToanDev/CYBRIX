import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, stubFetch } from '../../test/render';
import { EndSessionDialog } from './EndSessionDialog';

const PREVIEW = { sessionId: 'g1', activeSeconds: 5400, priceSnapshotVnd: 10000, estimatedAmountVnd: 15000, walletBalanceVnd: 50000 };
const SETTLEMENT = {
  sessionId: 'g1', activeSeconds: 5400, priceSnapshotVnd: 10000, totalAmountVnd: 15000, paymentStatus: 'CONFIRMED',
  payment: { id: 'p1', method: 'WALLET', status: 'CONFIRMED', amountVnd: 15000 }, walletBalanceVnd: 35000,
};

describe('EndSessionDialog', () => {
  beforeEach(() => {
    document.cookie = 'cg_csrf=t; path=/';
  });

  it('hiện thời lượng, giá snapshot và số tiền do server tính', async () => {
    stubFetch({ 'GET /api/v1/gaming-sessions/g1/preview-settlement': () => ({ status: 200, body: PREVIEW }) });
    renderWithProviders(<EndSessionDialog sessionId="g1" stationCode="PC-08" hasCustomer onClose={() => undefined} />);
    expect(await screen.findByText('1 giờ 30 phút')).toBeInTheDocument();
    expect(screen.getByText('10.000 ₫/giờ')).toBeInTheDocument();
    expect(screen.getByText('15.000 ₫')).toBeInTheDocument();
  });

  it('bấm Xác nhận 2 lần nhanh → 1 request, có Idempotency-Key', async () => {
    let resolve!: () => void;
    const gate = new Promise<void>((r) => (resolve = r));
    const { calls, fn } = stubFetch({
      'GET /api/v1/gaming-sessions/g1/preview-settlement': () => ({ status: 200, body: PREVIEW }),
      'POST /api/v1/gaming-sessions/g1/end': () => ({ status: 200, body: SETTLEMENT }),
    });
    const inner = fn.getMockImplementation()!;
    fn.mockImplementation(async (input, init) => {
      if (String(input).endsWith('/end')) await gate;
      return inner(input, init);
    });
    renderWithProviders(<EndSessionDialog sessionId="g1" stationCode="PC-08" hasCustomer onClose={() => undefined} />);
    await screen.findByText('15.000 ₫');
    const btn = screen.getByRole('button', { name: 'Xác nhận' });
    await userEvent.click(btn);
    await userEvent.click(btn);
    resolve();
    expect(await screen.findByText(/Đã thanh toán/)).toBeInTheDocument();
    const ends = calls.filter((c) => c.url.endsWith('/end'));
    expect(ends).toHaveLength(1);
    expect(new Headers(ends[0].init?.headers).get('Idempotency-Key')).toMatch(/.{8,}/);
    expect(JSON.parse(String(ends[0].init?.body))).toEqual({ paymentMethod: 'WALLET' });
  });

  it('CASH chưa tick "Đã nhận đủ tiền mặt" → nút Xác nhận disabled', async () => {
    stubFetch({ 'GET /api/v1/gaming-sessions/g1/preview-settlement': () => ({ status: 200, body: PREVIEW }) });
    renderWithProviders(<EndSessionDialog sessionId="g1" stationCode="PC-08" hasCustomer onClose={() => undefined} />);
    await screen.findByText('15.000 ₫');
    await userEvent.click(screen.getByLabelText('Tiền mặt'));
    expect(screen.getByRole('button', { name: 'Xác nhận' })).toBeDisabled();
    await userEvent.click(screen.getByLabelText('Đã nhận đủ tiền mặt'));
    expect(screen.getByRole('button', { name: 'Xác nhận' })).toBeEnabled();
  });

  it('khách vãng lai: không có lựa chọn Ví; kết quả PENDING hiển thị số tiền còn nợ', async () => {
    stubFetch({
      'GET /api/v1/gaming-sessions/g1/preview-settlement': () => ({ status: 200, body: { ...PREVIEW, walletBalanceVnd: undefined } }),
      'POST /api/v1/gaming-sessions/g1/end': () => ({
        status: 200,
        body: { ...SETTLEMENT, paymentStatus: 'PENDING', amountDueVnd: 15000, payment: { id: 'p1', method: 'DEFERRED', status: 'PENDING', amountVnd: 15000 } },
      }),
    });
    renderWithProviders(<EndSessionDialog sessionId="g1" stationCode="PC-08" hasCustomer={false} onClose={() => undefined} />);
    await screen.findByText('15.000 ₫');
    expect(screen.queryByLabelText('Ví khách hàng')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    await waitFor(() => expect(screen.getByText(/Chờ thanh toán/)).toBeInTheDocument());
    expect(screen.getByText('Còn nợ').closest('div')).toHaveTextContent('Còn nợ15.000 ₫');
  });

  it('Review F3: chọn Ví nhưng ví không đủ → báo rõ "Ví không đủ" và số tiền đã ghi nợ', async () => {
    stubFetch({
      'GET /api/v1/gaming-sessions/g1/preview-settlement': () => ({ status: 200, body: { ...PREVIEW, walletBalanceVnd: 5000 } }),
      'POST /api/v1/gaming-sessions/g1/end': () => ({
        status: 200,
        body: { ...SETTLEMENT, paymentStatus: 'PENDING', amountDueVnd: 15000, walletBalanceVnd: 5000, payment: { id: 'p1', method: 'DEFERRED', status: 'PENDING', amountVnd: 15000 } },
      }),
    });
    renderWithProviders(<EndSessionDialog sessionId="g1" stationCode="PC-08" hasCustomer onClose={() => undefined} />);
    await screen.findByText('15.000 ₫');
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Ví không đủ tiền — đã ghi nợ 15.000 ₫');
  });
});
