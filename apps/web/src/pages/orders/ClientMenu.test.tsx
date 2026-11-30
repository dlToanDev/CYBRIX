import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders, stubFetch } from '../../test/render';
import { ClientMenu } from './ClientMenu';
import { MenuPage } from './MenuPage';
import { OrderCard } from './OrderCard';
import { MenuImage } from './MenuImage';
import type { MenuItem, ServiceOrder } from './types';

const customer = { id: 'customer1', username: 'customer01', role: 'CUSTOMER', permissions: ['self.read'] };
const food: MenuItem = {
  id: 'food1',
  code: 'MI',
  name: 'Mì trứng',
  description: 'Mì nóng',
  category: 'FOOD',
  priceVnd: 20_000,
  available: true,
  active: true,
  version: 0,
  imageUrl: null,
};
const drink: MenuItem = {
  ...food,
  id: 'drink1',
  code: 'TRA',
  name: 'Trà đào',
  category: 'DRINK',
  priceVnd: 25_000,
};
const soldOut: MenuItem = { ...drink, id: 'out1', code: 'COCA', name: 'Coca', available: false };
const order: ServiceOrder = {
  id: 'order1',
  code: 'OD-000001',
  number: 1,
  sessionId: 'session1',
  customerName: 'Khách test',
  stationCode: 'PC-08',
  status: 'PENDING',
  note: '',
  cancellationReason: null,
  totalVnd: 40_000,
  paidAt: null,
  paymentStatus: 'UNPAID',
  version: 0,
  createdAt: '2026-11-24T00:00:00Z',
  items: [{ id: 'line1', menuItemId: food.id, name: food.name, unitPriceVnd: food.priceVnd, quantity: 2 }],
};
function routes() {
  return {
    'GET /api/v1/menu': () => ({ status: 200, body: [food, drink, soldOut] }),
    'GET /api/v1/orders': () => ({ status: 200, body: { items: [], total: 0 } }),
  };
}

it('filters categories and search, and prevents adding sold-out dishes', async () => {
  stubFetch(routes());
  renderWithProviders(<ClientMenu sessionId="session1" online />, { user: customer });
  expect(await screen.findByRole('button', { name: 'Thêm Mì trứng' })).toBeEnabled();
  expect(screen.getByRole('button', { name: 'Thêm Coca' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Nước uống' }));
  expect(screen.queryByRole('button', { name: 'Thêm Mì trứng' })).toBeNull();
  await userEvent.type(screen.getByLabelText('Tìm món'), 'Trà');
  expect(screen.getByRole('button', { name: 'Thêm Trà đào' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Thêm Coca' })).toBeNull();
});

it('builds quantities and note, retries the identical request after lost response and clears only on success', async () => {
  let attempts = 0;
  const { calls } = stubFetch({
    ...routes(),
    'POST /api/v1/orders': () => {
      attempts++;
      return attempts === 1
        ? { status: 503, body: { error: { message: 'Mạng gián đoạn' } } }
        : { status: 201, body: order };
    },
  });
  renderWithProviders(<ClientMenu sessionId="session1" online />, { user: customer });
  await userEvent.click(await screen.findByRole('button', { name: 'Thêm Mì trứng' }));
  await userEvent.click(screen.getByRole('button', { name: 'Tăng Mì trứng' }));
  await userEvent.type(screen.getByLabelText('Ghi chú gọi món'), 'Không cay');
  await userEvent.click(screen.getByRole('button', { name: 'Gửi đơn đến quầy' }));
  expect(await screen.findByText('Mạng gián đoạn')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Xóa Mì trứng' })).toBeDisabled();
  await userEvent.click(screen.getByRole('button', { name: 'Thử gửi lại cùng đơn' }));
  expect(await screen.findByText(/Đã gửi đơn OD-000001/)).toBeInTheDocument();
  const posts = calls.filter((c) => c.init?.method === 'POST');
  expect(posts).toHaveLength(2);
  expect(posts[0].init?.body).toBe(posts[1].init?.body);
  expect(new Headers(posts[0].init?.headers).get('Idempotency-Key')).toBe(
    new Headers(posts[1].init?.headers).get('Idempotency-Key'),
  );
  expect(JSON.parse(String(posts[0].init?.body))).toEqual({
    items: [{ menuItemId: food.id, quantity: 2, expectedPriceVnd: 20_000 }],
    note: 'Không cay',
  });
  expect(screen.getByLabelText('Ghi chú gọi món')).toHaveValue('');
  expect(screen.queryByRole('button', { name: 'Xóa Mì trứng' })).toBeNull();
});

it('allows editing after a business rejection and requires a connection before ordering', async () => {
  stubFetch({
    ...routes(),
    'POST /api/v1/orders': () => ({ status: 409, body: { error: { message: 'Món đã hết' } } }),
  });
  const { rerender } = renderWithProviders(<ClientMenu sessionId="session1" online={false} />, {
    user: customer,
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Thêm Mì trứng' }));
  expect(screen.getByRole('button', { name: 'Gửi đơn đến quầy' })).toBeDisabled();
  // A new provider render would reset the cart: retain the component and its own state through this test separately.
  rerender(<div />);
  renderWithProviders(<ClientMenu sessionId="session1" online />, { user: customer });
  await userEvent.click(await screen.findByRole('button', { name: 'Thêm Mì trứng' }));
  await userEvent.click(screen.getByRole('button', { name: 'Gửi đơn đến quầy' }));
  expect(await screen.findByText('Món đã hết')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Xóa Mì trứng' })).toBeEnabled();
});

it('shows customer cancellation only before staff acceptance', async () => {
  const { calls } = stubFetch({
    'PATCH /api/v1/orders/order1/status': () => ({ status: 200, body: { ...order, status: 'CANCELLED' } }),
  });
  renderWithProviders(<OrderCard order={order} />, { user: customer });
  await userEvent.click(screen.getByRole('button', { name: 'Hủy đơn' }));
  await userEvent.type(screen.getByLabelText('Lý do hủy đơn'), 'Đổi món');
  await userEvent.click(screen.getByRole('button', { name: 'Xác nhận hủy đơn' }));
  await waitFor(() => expect(calls).toHaveLength(1));
  expect(JSON.parse(String(calls[0].init?.body))).toEqual({
    status: 'CANCELLED',
    version: 0,
    reason: 'Đổi món',
  });
  expect(screen.queryByRole('button', { name: 'Nhận đơn' })).toBeNull();
});

it('requires an explicit cash confirmation with the order total', async () => {
  const { calls } = stubFetch({
    'POST /api/v1/orders/order1/confirm-cash': () => ({
      status: 200,
      body: { ...order, paymentStatus: 'PAID' },
    }),
  });
  renderWithProviders(<OrderCard order={{ ...order, status: 'SERVED' }} />);
  await userEvent.click(screen.getByRole('button', { name: 'Xác nhận thu tiền' }));
  const dialog = screen.getByRole('dialog');
  expect(dialog).toHaveTextContent('40.000');
  await userEvent.click(within(dialog).getByRole('button', { name: /Đã thu/ }));
  await waitFor(() => expect(calls).toHaveLength(1));
  expect(JSON.parse(String(calls[0].init?.body))).toEqual({ cashReceivedConfirmed: true });
  expect(new Headers(calls[0].init?.headers).get('Idempotency-Key')).toBeTruthy();
});

it('adds menu products with integer VND prices and explicit availability', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/menu': () => ({ status: 200, body: [] }),
    'POST /api/v1/menu': () => ({ status: 201, body: food }),
  });
  renderWithProviders(<MenuPage />);
  await userEvent.click(screen.getByRole('button', { name: 'Thêm món' }));
  await userEvent.type(screen.getByLabelText('Mã món'), 'mi-trung');
  await userEvent.type(screen.getByLabelText('Tên món', { exact: true }), 'Mì trứng');
  await userEvent.type(screen.getByLabelText('Giá bán (VND)'), '20000');
  await userEvent.click(screen.getByRole('button', { name: 'Lưu món' }));
  await waitFor(() => expect(calls.some((c) => c.init?.method === 'POST')).toBe(true));
  expect(JSON.parse(String(calls.find((c) => c.init?.method === 'POST')!.init?.body))).toMatchObject({
    code: 'MI-TRUNG',
    name: 'Mì trứng',
    priceVnd: 20_000,
    category: 'FOOD',
    available: true,
    active: true,
  });
});

it('previews a selected photo and includes it in the same create request', async () => {
  const { calls } = stubFetch({
    'GET /api/v1/menu': () => ({ status: 200, body: [] }),
    'POST /api/v1/menu': () => ({ status: 201, body: food }),
  });
  renderWithProviders(<MenuPage />);
  await userEvent.click(screen.getByRole('button', { name: 'Thêm món' }));
  await userEvent.type(screen.getByLabelText('Mã món'), 'MI-ANH');
  await userEvent.type(screen.getByLabelText('Tên món', { exact: true }), 'Mì có ảnh');
  await userEvent.type(screen.getByLabelText('Giá bán (VND)'), '20000');
  await userEvent.upload(
    screen.getByLabelText('Ảnh món'),
    new File(['test-image'], 'meal.png', { type: 'image/png' }),
  );
  expect(await screen.findByRole('img', { name: 'Ảnh Mì có ảnh' })).toHaveAttribute(
    'src',
    expect.stringMatching(/^data:image\/png;base64,/),
  );
  await userEvent.click(screen.getByRole('button', { name: 'Lưu món' }));
  await waitFor(() => expect(calls.some((c) => c.init?.method === 'POST')).toBe(true));
  expect(JSON.parse(String(calls.find((c) => c.init?.method === 'POST')!.init?.body)).image).toBe(
    'data:image/png;base64,dGVzdC1pbWFnZQ==',
  );
});

it('rejects oversized files before reading or sending them', async () => {
  const { calls } = stubFetch({ 'GET /api/v1/menu': () => ({ status: 200, body: [] }) });
  renderWithProviders(<MenuPage />);
  await userEvent.click(screen.getByRole('button', { name: 'Thêm món' }));
  await userEvent.upload(
    screen.getByLabelText('Ảnh món'),
    new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'large.jpg', { type: 'image/jpeg' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('tối đa 2 MB');
  expect(screen.getByRole('button', { name: 'Lưu món' })).toBeDisabled();
  expect(calls.some((c) => c.init?.method === 'POST')).toBe(false);
});

it('removes an existing photo explicitly while normal availability edits omit the photo', async () => {
  const withPhoto = { ...food, imageUrl: '/api/v1/menu/food1/image?v=old' };
  const { calls } = stubFetch({
    'GET /api/v1/menu': () => ({ status: 200, body: [withPhoto] }),
    'PATCH /api/v1/menu/food1': () => ({ status: 200, body: { ...food, version: 1 } }),
  });
  renderWithProviders(<MenuPage />);
  await userEvent.click(await screen.findByRole('button', { name: 'Báo hết món' }));
  await waitFor(() => expect(calls.some((c) => c.init?.method === 'PATCH')).toBe(true));
  const first = calls.find((c) => c.init?.method === 'PATCH')!;
  expect(JSON.parse(String(first.init?.body))).not.toHaveProperty('image');
  await userEvent.click(screen.getByRole('button', { name: 'Sửa món' }));
  await userEvent.click(screen.getByRole('button', { name: 'Gỡ ảnh' }));
  await userEvent.click(screen.getByRole('button', { name: 'Lưu món' }));
  await waitFor(() => expect(calls.filter((c) => c.init?.method === 'PATCH')).toHaveLength(2));
  expect(JSON.parse(String(calls.filter((c) => c.init?.method === 'PATCH')[1].init?.body)).image).toBeNull();
});

it('falls back to the category icon on a broken image and tries a replacement URL', () => {
  const { rerender } = renderWithProviders(<MenuImage src="/missing.webp" name="Mì" category="FOOD" />);
  fireEvent.error(screen.getByRole('img', { name: 'Ảnh Mì' }));
  expect(screen.queryByRole('img')).toBeNull();
  rerender(<MenuImage src="/replacement.webp" name="Mì" category="FOOD" />);
  expect(screen.getByRole('img')).toHaveAttribute('src', '/replacement.webp');
});
