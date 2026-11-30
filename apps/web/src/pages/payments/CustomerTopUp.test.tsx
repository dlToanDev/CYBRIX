import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../../api/client';
import { renderWithProviders, STAFF_USER, stubFetch } from '../../test/render';
import { CustomerTopUpButton, CustomerTopUpDialog } from './CustomerTopUpDialog';

const customer = { id: 'u-member', username: 'member', role: 'CUSTOMER', permissions: ['self.read'] };
const transfer = {
  id: 'q1',
  reference: 'CG12345678901234567890',
  kind: 'TOP_UP',
  status: 'PENDING',
  amountVnd: 50_000,
  bankBin: '970436',
  bankName: 'Vietcombank',
  accountNumber: '0012345678901',
  accountName: 'NGUYEN VAN TEST',
  bankReference: null,
  customerName: 'Khách hội viên',
  stationCode: null,
  canPay: true,
  qrDataUrl: 'data:image/png;base64,aGVsbG8=',
  createdAt: '2026-11-26T03:00:00Z',
  confirmedAt: null,
};

it('creates a customer-scoped QR without choosing another customer or exposing confirmation controls', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/me/top-ups': () => ({ status: 200, body: { items: [], total: 0, page: 1 } }),
    'POST /api/v1/me/top-ups': () => ({ status: 201, body: transfer }),
    'GET /api/v1/me/top-ups/q1': () => ({ status: 200, body: transfer }),
  });
  renderWithProviders(<CustomerTopUpButton />, { user: customer });
  expect(calls).toHaveLength(0);
  await userEvent.click(screen.getByRole('button', { name: 'Nạp tiền' }));
  await userEvent.click(screen.getByRole('button', { name: 'Tạo QR nạp tiền' }));
  const dialog = await screen.findByRole('dialog', { name: 'Nạp tiền bằng QR' });
  expect(await within(dialog).findByRole('img', { name: 'Mã QR chuyển 50.000 ₫' })).toBeInTheDocument();
  expect(within(dialog).getByText(/Đang chờ quầy xác nhận chuyển khoản/)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Xác nhận nhận tiền' })).toBeNull();
  expect(screen.queryByLabelText('Mã giao dịch trên ngân hàng')).toBeNull();
  const post = calls.find((c) => c.init?.method === 'POST')!;
  expect(JSON.parse(String(post.init?.body))).toEqual({ amountVnd: 50_000 });
  expect(new Headers(post.init?.headers).get('Idempotency-Key')).toBeTruthy();
  expect(calls.every((c) => c.url.startsWith('/api/v1/me/top-ups'))).toBe(true);
});

it('reopens a pending request from history without creating another request', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/me/top-ups': () => ({ status: 200, body: { items: [transfer], total: 1, page: 1 } }),
    'GET /api/v1/me/top-ups/q1': () => ({ status: 200, body: transfer }),
  });
  renderWithProviders(<CustomerTopUpDialog onClose={() => undefined} />, { user: customer });
  await userEvent.click(await screen.findByRole('button', { name: `Xem yêu cầu ${transfer.reference}` }));
  expect(await screen.findByRole('img', { name: 'Mã QR chuyển 50.000 ₫' })).toBeInTheDocument();
  expect(calls.every((c) => c.init?.method === 'GET')).toBe(true);
});

it('preserves the amount and idempotency key after a lost response and retries without duplicate intent', async () => {
  let attempts = 0;
  const { calls } = stubFetch({
    'GET /api/v1/me/top-ups': () => ({ status: 200, body: { items: [], total: 0, page: 1 } }),
    'POST /api/v1/me/top-ups': () => ({
      status: ++attempts === 1 ? 503 : 201,
      body: attempts === 1 ? { error: { message: 'Mạng gián đoạn' } } : transfer,
    }),
    'GET /api/v1/me/top-ups/q1': () => ({ status: 200, body: transfer }),
  });
  renderWithProviders(<CustomerTopUpDialog onClose={() => undefined} />, { user: customer });
  await userEvent.click(screen.getByRole('button', { name: 'Tạo QR nạp tiền' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Mạng gián đoạn');
  expect(screen.getByLabelText('Số tiền muốn nạp (VND)')).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Thử tạo lại QR' }));
  expect(await screen.findByRole('img', { name: 'Mã QR chuyển 50.000 ₫' })).toBeInTheDocument();
  const posts = calls.filter((c) => c.init?.method === 'POST');
  expect(posts).toHaveLength(2);
  expect(posts[0].init?.body).toBe(posts[1].init?.body);
  expect(new Headers(posts[0].init?.headers).get('Idempotency-Key')).toBe(
    new Headers(posts[1].init?.headers).get('Idempotency-Key'),
  );
});

function Balance() {
  const query = useQuery({
    queryKey: ['my-account', customer.id],
    queryFn: () => apiFetch<{ walletBalanceVnd: number }>('/me'),
  });
  return <output aria-label="Số dư hiện tại">{query.data?.walletBalanceVnd ?? 'loading'}</output>;
}

it('refreshes the wallet when the server confirms payment and removes the payable QR', async () => {
  let confirmed = false;
  stubFetch({
    'GET /api/v1/me': () => ({ status: 200, body: { walletBalanceVnd: confirmed ? 50_000 : 0 } }),
    'GET /api/v1/me/top-ups': () => ({ status: 200, body: { items: [transfer], total: 1, page: 1 } }),
    'GET /api/v1/me/top-ups/q1': () => ({
      status: 200,
      body: confirmed
        ? { ...transfer, status: 'CONFIRMED', canPay: false, qrDataUrl: null, bankReference: 'FT-TEST' }
        : transfer,
    }),
  });
  renderWithProviders(
    <>
      <Balance />
      <CustomerTopUpDialog onClose={() => undefined} />
    </>,
    { user: customer },
  );
  await userEvent.click(await screen.findByRole('button', { name: `Xem yêu cầu ${transfer.reference}` }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Kiểm tra trạng thái' })).toBeEnabled());
  expect(screen.getByLabelText('Số dư hiện tại')).toHaveTextContent('0');
  confirmed = true;
  await userEvent.click(screen.getByRole('button', { name: 'Kiểm tra trạng thái' }));
  expect(await screen.findByText('Nạp tiền thành công')).toBeInTheDocument();
  await waitFor(() => expect(screen.getByLabelText('Số dư hiện tại')).toHaveTextContent('50000'));
  expect(screen.queryByRole('img')).toBeNull();
});

it('rejects an invalid amount and explains disabled QR without creating a fake success', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/me/top-ups': () => ({ status: 200, body: { items: [], total: 0, page: 1 } }),
    'POST /api/v1/me/top-ups': () => ({
      status: 409,
      body: { error: { code: 'QR_NOT_CONFIGURED', message: 'Quầy chưa bật nhận chuyển khoản QR.' } },
    }),
  });
  renderWithProviders(<CustomerTopUpDialog onClose={() => undefined} />, { user: customer });
  await userEvent.clear(screen.getByLabelText('Số tiền muốn nạp (VND)'));
  await userEvent.type(screen.getByLabelText('Số tiền muốn nạp (VND)'), '999');
  await userEvent.click(screen.getByRole('button', { name: 'Tạo QR nạp tiền' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Số tiền phải là số nguyên');
  expect(calls.some((c) => c.init?.method === 'POST')).toBe(false);
  await userEvent.click(screen.getByRole('button', { name: '50.000 ₫' }));
  await userEvent.click(screen.getByRole('button', { name: 'Tạo QR nạp tiền' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Quầy chưa bật');
  expect(screen.getByLabelText('Số tiền muốn nạp (VND)')).toBeEnabled();
  expect(screen.queryByText('Nạp tiền thành công')).toBeNull();
});

it.each([null, STAFF_USER])('does not offer self-service top-up to user %j', (user) => {
  const { calls } = stubFetch({});
  renderWithProviders(<CustomerTopUpButton />, { user });
  expect(screen.queryByRole('button', { name: 'Nạp tiền' })).toBeNull();
  expect(calls).toHaveLength(0);
});
