import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import type { Customer } from '../../api/types';
import { TopUpDialog } from '../customers/TopUpDialog';
import { QrTransferDialog } from './QrTransferDialog';
import { QrPaymentsPage } from './QrPaymentsPage';

const SETTINGS = {
  enabled: true,
  bankBin: '970436',
  bankName: 'Vietcombank',
  accountNumber: '0012345678901',
  accountName: 'NGUYEN VAN TEST',
  version: 1,
};
const TRANSFER = {
  ...SETTINGS,
  id: 'qr1',
  reference: 'CG12345678901234567890',
  kind: 'TOP_UP',
  status: 'PENDING',
  amountVnd: 50_000,
  customerName: 'Khách QR',
  stationCode: null,
  bankReference: null,
  canPay: true,
  qrDataUrl: 'data:image/png;base64,aGVsbG8=',
  createdAt: '2026-11-23T10:00:00Z',
  confirmedAt: null,
};
const customer: Customer = {
  id: 'c1',
  displayName: 'Khách QR',
  walletBalanceVnd: 0,
  hasPortalAccount: false,
  account: null,
  phone: null,
  isSimulated: true,
  walletId: 'w1',
  createdAt: '',
};

it('QR top-up creates a pending request without calling direct credit and without requiring received checkbox', async () => {
  const { calls } = stubFetch({
    'POST /api/v1/qr-payments/top-ups/c1': () => ({ status: 201, body: TRANSFER }),
    'GET /api/v1/qr-payments/qr1': () => ({ status: 200, body: TRANSFER }),
  });
  renderWithProviders(<TopUpDialog customer={customer} onClose={() => undefined} />, { user: STAFF_USER });
  await userEvent.type(screen.getByLabelText('Số tiền (VND)'), '50.000');
  await userEvent.selectOptions(screen.getByLabelText('Phương thức'), 'BANK_QR');
  expect(screen.queryByLabelText('Đã nhận đủ tiền')).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Tạo QR nạp ví' }));
  expect(await screen.findByRole('img', { name: 'Mã QR chuyển 50.000 ₫' })).toBeInTheDocument();
  const created = calls.find((c) => c.url.endsWith('/top-ups/c1'))!;
  expect(JSON.parse(String(created.init?.body))).toEqual({ amountVnd: 50_000 });
  expect(new Headers(created.init?.headers).get('Idempotency-Key')).toBeTruthy();
  expect(calls.some((c) => c.url.includes('/wallets/'))).toBe(false);
});

it('requires actual bank confirmation and reference; successful confirmation removes payable QR', async () => {
  let paid = false;
  const result = () => ({
    ...TRANSFER,
    status: paid ? 'CONFIRMED' : 'PENDING',
    canPay: !paid,
    qrDataUrl: paid ? null : TRANSFER.qrDataUrl,
    bankReference: paid ? 'FT123456' : null,
  });
  const { calls } = stubFetch({
    'GET /api/v1/qr-payments/qr1': () => ({ status: 200, body: result() }),
    'POST /api/v1/qr-payments/qr1/confirm': () => {
      paid = true;
      return { status: 200, body: result() };
    },
  });
  renderWithProviders(<QrTransferDialog id="qr1" onClose={() => undefined} />, { user: STAFF_USER });
  const button = await screen.findByRole('button', { name: 'Xác nhận nhận tiền' });
  expect(button).toBeDisabled();
  await userEvent.type(screen.getByLabelText('Mã giao dịch trên ngân hàng'), 'FT123456');
  expect(button).toBeDisabled();
  await userEvent.click(screen.getByLabelText('Đã kiểm tra ngân hàng và nhận đủ 50.000 ₫'));
  await userEvent.click(button);
  expect(await screen.findByText('Đã xác nhận nhận tiền')).toBeInTheDocument();
  expect(screen.queryByRole('img')).toBeNull();
  const req = calls.find((c) => c.url.endsWith('/confirm'))!;
  expect(JSON.parse(String(req.init?.body))).toEqual({
    bankReference: 'FT123456',
    transferReceivedConfirmed: true,
  });
});

it('cancel requires explicit second confirmation', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/qr-payments/qr1': () => ({ status: 200, body: TRANSFER }),
    'POST /api/v1/qr-payments/qr1/cancel': () => ({
      status: 200,
      body: { ...TRANSFER, status: 'CANCELLED', canPay: false, qrDataUrl: null },
    }),
  });
  renderWithProviders(<QrTransferDialog id="qr1" onClose={() => undefined} />, { user: STAFF_USER });
  await userEvent.click(await screen.findByRole('button', { name: 'Hủy yêu cầu QR' }));
  expect(calls.some((c) => c.url.endsWith('/cancel'))).toBe(false);
  await userEvent.click(screen.getByRole('button', { name: 'Xác nhận hủy QR' }));
  await waitFor(() => expect(calls.filter((c) => c.url.endsWith('/cancel'))).toHaveLength(1));
});

it('staff can reopen pending transfer but cannot change bank settings', async () => {
  stubFetch({
    'GET /api/v1/qr-payments/settings': () => ({ status: 200, body: SETTINGS }),
    'GET /api/v1/qr-payments': () => ({ status: 200, body: { items: [TRANSFER], total: 1 } }),
    'GET /api/v1/qr-payments/qr1': () => ({ status: 200, body: TRANSFER }),
  });
  renderWithProviders(<QrPaymentsPage />, { user: STAFF_USER });
  await userEvent.click(await screen.findByRole('button', { name: 'Xem giao dịch' }));
  expect(await screen.findByRole('img')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Lưu cấu hình QR' })).toBeNull();
  expect(screen.queryByLabelText('Tên chủ tài khoản')).toBeNull();
});

it('Admin saves receiving account with optimistic version and keeps account number as a string', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/qr-payments/settings': () => ({ status: 200, body: SETTINGS }),
    'GET /api/v1/qr-payments': () => ({ status: 200, body: { items: [], total: 0 } }),
    'GET /api/v1/qr-payments/banks': () => ({
      status: 200,
      body: [{ bin: '970436', shortName: 'Vietcombank', name: 'Vietcombank' }],
    }),
    'PUT /api/v1/qr-payments/settings': () => ({ status: 200, body: { ...SETTINGS, version: 2 } }),
  });
  renderWithProviders(<QrPaymentsPage />);
  await screen.findByLabelText('Số tài khoản');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Lưu cấu hình QR' })).toBeEnabled());
  await userEvent.click(screen.getByRole('button', { name: 'Lưu cấu hình QR' }));
  await waitFor(() => expect(calls.some((c) => c.init?.method === 'PUT')).toBe(true));
  expect(JSON.parse(String(calls.find((c) => c.init?.method === 'PUT')!.init?.body))).toMatchObject({
    accountNumber: '0012345678901',
    version: 1,
  });
});
