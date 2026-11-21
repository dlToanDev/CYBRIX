import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, stubFetch } from '../../test/render';
import { TopUpDialog } from './TopUpDialog';

const CUSTOMER = { id: 'c1', displayName: 'Khách demo 01', phone: null, isSimulated: true, hasPortalAccount: true, walletId: 'w1', walletBalanceVnd: 0, createdAt: '2026-11-22T00:00:00Z' };

describe('TopUpDialog', () => {
  beforeEach(() => {
    document.cookie = 'cg_csrf=t; path=/';
  });

  it('số tiền "abc" → lỗi validation, không gọi API', async () => {
    const { calls } = stubFetch({});
    renderWithProviders(<TopUpDialog customer={CUSTOMER} onClose={() => undefined} />);
    await userEvent.type(screen.getByLabelText('Số tiền (VND)'), 'abc');
    await userEvent.click(screen.getByLabelText('Đã nhận đủ tiền'));
    await userEvent.click(screen.getByRole('button', { name: 'Nạp tiền' }));
    expect(screen.getByText('Số tiền phải là số nguyên từ 1.000 đến 10.000.000')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });

  it('chưa tick "Đã nhận đủ tiền" → nút Nạp tiền disabled', async () => {
    stubFetch({});
    renderWithProviders(<TopUpDialog customer={CUSTOMER} onClose={() => undefined} />);
    await userEvent.type(screen.getByLabelText('Số tiền (VND)'), '50000');
    expect(screen.getByRole('button', { name: 'Nạp tiền' })).toBeDisabled();
  });

  it('nạp 50.000 → gửi body đúng + Idempotency-Key, hiện số dư mới', async () => {
    const { calls } = stubFetch({
      'POST /api/v1/wallets/c1/top-ups': () => ({ status: 201, body: { transaction: { id: 't1', amountVnd: 50000 }, balanceVnd: 50000 } }),
    });
    renderWithProviders(<TopUpDialog customer={CUSTOMER} onClose={() => undefined} />);
    await userEvent.type(screen.getByLabelText('Số tiền (VND)'), '50.000');
    await userEvent.click(screen.getByLabelText('Đã nhận đủ tiền'));
    await userEvent.click(screen.getByRole('button', { name: 'Nạp tiền' }));
    expect(await screen.findByText(/Số dư mới/)).toHaveTextContent('50.000 ₫');
    expect(JSON.parse(String(calls[0].init?.body))).toEqual({ amountVnd: 50000, method: 'CASH', cashReceivedConfirmed: true });
    expect(new Headers(calls[0].init?.headers).get('Idempotency-Key')).toBeTruthy();
  });
});
