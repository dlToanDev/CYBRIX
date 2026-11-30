import { expect, test, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import seed from './seed.json' with { type: 'json' };

async function login(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill(username);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
}
async function csrf(page: Page) {
  return (await page.context().cookies()).find((c) => c.name === 'cg_csrf')!.value;
}

test('Admin configures QR; Staff creates/reopens/verifies top-up and wallet changes only after receipt confirmation', async ({
  page,
}) => {
  await login(page, 'admin', seed.SEED_ADMIN_PASSWORD);
  await page.getByRole('link', { name: 'Thanh toán QR', exact: true }).click();
  await page.getByLabel('Ngân hàng', { exact: true }).selectOption('970436');
  await page.getByLabel('Số tài khoản', { exact: true }).fill('0012345678901');
  await page.getByLabel('Tên chủ tài khoản').fill('NGUYEN VAN TEST');
  await page.getByLabel('Bật nhận thanh toán QR').check();
  await page.getByRole('button', { name: 'Lưu cấu hình QR' }).click();
  await expect(page.getByText('Đã lưu cấu hình QR')).toBeVisible();
  mkdirSync(resolve('../../tmp'), { recursive: true });
  await page.screenshot({ path: '../../tmp/qr-payment-management.png', fullPage: true });

  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await login(page, 'staff1', seed.SEED_STAFF_PASSWORD);
  await page.getByRole('link', { name: 'Thanh toán QR', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Lưu cấu hình QR' })).toHaveCount(0);
  const token = await csrf(page);
  const forbidden = await page.request.put('/api/v1/qr-payments/settings', {
    headers: { 'X-CSRF-Token': token },
    data: {
      enabled: true,
      bankBin: '970436',
      accountNumber: '999999999',
      accountName: 'NGUYEN VAN TEST',
      version: 1,
    },
  });
  expect(forbidden.status()).toBe(403);
  const name = `Khách QR ${Date.now()}`;
  const c = await page.request.post('/api/v1/customers', {
    headers: { 'X-CSRF-Token': token },
    data: { displayName: name },
  });
  expect(c.status()).toBe(201);
  const customer = await c.json();
  await page.getByRole('link', { name: 'Khách hàng', exact: true }).click();
  await page.getByLabel('Tìm theo tên hoặc số điện thoại').fill(name);
  await page
    .getByRole('row')
    .filter({ hasText: name })
    .getByRole('button', { name: 'Nạp tiền', exact: true })
    .click();
  await page.getByLabel('Số tiền (VND)').fill('50.000');
  await page.getByLabel('Phương thức').selectOption('BANK_QR');
  const createdResponse = page.waitForResponse(
    (r) => r.url().includes(`/qr-payments/top-ups/${customer.id}`) && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Tạo QR nạp ví' }).click();
  const transfer = await (await createdResponse).json();
  const qrDialog = page.getByRole('dialog', { name: 'Thanh toán chuyển khoản QR' });
  await expect(qrDialog.getByRole('img')).toBeVisible();
  expect(transfer.qrPayload).toContain(transfer.reference);
  writeFileSync(
    resolve('../../tmp/qr-payment-code.png'),
    Buffer.from(transfer.qrDataUrl.split(',')[1], 'base64'),
  );
  writeFileSync(resolve('../../tmp/qr-payment-payload.txt'), transfer.qrPayload);
  await page.screenshot({ path: '../../tmp/qr-topup-payment.png', fullPage: true });
  expect((await (await page.request.get(`/api/v1/customers/${customer.id}`)).json()).walletBalanceVnd).toBe(
    0,
  );
  await qrDialog.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.getByRole('link', { name: 'Thanh toán QR', exact: true }).click();
  await page
    .getByRole('row')
    .filter({ hasText: transfer.reference })
    .getByRole('button', { name: 'Xem giao dịch' })
    .click();
  const reopened = page.getByRole('dialog', { name: 'Thanh toán chuyển khoản QR' });
  await expect(reopened.getByRole('img')).toBeVisible();
  await expect(reopened.getByRole('button', { name: 'Xác nhận nhận tiền' })).toBeDisabled();
  await reopened.getByLabel('Mã giao dịch trên ngân hàng').fill(`FT${Date.now()}`);
  await reopened.getByLabel('Đã kiểm tra ngân hàng và nhận đủ 50.000 ₫').check();
  await reopened.getByRole('button', { name: 'Xác nhận nhận tiền' }).click();
  await expect(reopened.getByText('Đã xác nhận nhận tiền')).toBeVisible();
  await expect(reopened.getByRole('img')).toHaveCount(0);
  expect((await (await page.request.get(`/api/v1/customers/${customer.id}`)).json()).walletBalanceVnd).toBe(
    50_000,
  );
  await reopened.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.getByLabel('Lọc trạng thái QR').selectOption('CONFIRMED');
  await expect(page.getByRole('row').filter({ hasText: transfer.reference })).toContainText('Đã nhận tiền');
});

test('guest session ends with exact pending invoice then pays using QR', async ({ page }) => {
  await login(page, 'staff1', seed.SEED_STAFF_PASSWORD);
  const token = await csrf(page);
  const floor = await (await page.request.get('/api/v1/floor-plan')).json();
  const stations = floor.zones.flatMap(
    (z: { stations: { id: string; code: string; session: unknown; maintenanceStatus: string }[] }) =>
      z.stations,
  );
  const station = stations.find(
    (s: { session: unknown; maintenanceStatus: string }) => !s.session && s.maintenanceStatus === 'NORMAL',
  );
  const started = await page.request.post('/api/v1/gaming-sessions', {
    headers: { 'X-CSRF-Token': token },
    data: { stationId: station.id, customerId: null },
  });
  expect(started.status()).toBe(201);
  const session = await started.json();
  await expect
    .poll(
      async () =>
        (await (await page.request.get(`/api/v1/gaming-sessions/${session.id}/preview-settlement`)).json())
          .estimatedAmountVnd,
    )
    .toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Sơ đồ phòng máy', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(station.code) }).click();
  await page.getByRole('button', { name: 'Kết thúc phiên', exact: true }).click();
  const end = page.getByRole('dialog', { name: `Kết thúc phiên ${station.code}` });
  await end.getByLabel('Chuyển khoản QR').check();
  const createdResponse = page.waitForResponse(
    (r) => /\/qr-payments\/payments\//.test(r.url()) && r.request().method() === 'POST',
  );
  await end.getByRole('button', { name: 'Xác nhận', exact: true }).click();
  const transfer = await (await createdResponse).json();
  const dialog = page.getByRole('dialog', { name: 'Thanh toán chuyển khoản QR' });
  await expect(dialog.getByRole('img')).toBeVisible();
  const payment = await (await page.request.get(`/api/v1/payments/${transfer.paymentId}`)).json();
  expect(payment.status).toBe('PENDING');
  expect(payment.amountVnd).toBe(transfer.amountVnd);
  await dialog.getByLabel('Mã giao dịch trên ngân hàng').fill(`FTSESSION${Date.now()}`);
  await dialog.getByRole('checkbox', { name: /Đã kiểm tra ngân hàng/ }).check();
  await dialog.getByRole('button', { name: 'Xác nhận nhận tiền' }).click();
  await expect(dialog.getByText('Đã xác nhận nhận tiền')).toBeVisible();
  const paid = await (await page.request.get(`/api/v1/payments/${transfer.paymentId}`)).json();
  expect(paid).toMatchObject({ method: 'BANK_QR', status: 'CONFIRMED', amountVnd: transfer.amountVnd });
});
