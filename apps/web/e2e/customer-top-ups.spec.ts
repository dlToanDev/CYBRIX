import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import seed from './seed.json' with { type: 'json' };

test('a zero-balance customer tops up from home, resumes QR after reload and opens a gaming session after counter approval', async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill('admin');
  await page.getByLabel('Mật khẩu', { exact: true }).fill(seed.SEED_ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tổng quan', exact: true })).toBeVisible();
  await page.goto('/qr-payments');
  await page.getByLabel('Ngân hàng', { exact: true }).selectOption('970436');
  await page.getByLabel('Số tài khoản', { exact: true }).fill('0012345678901');
  await page.getByLabel('Tên chủ tài khoản', { exact: true }).fill('NGUYEN VAN TEST');
  await page.getByLabel('Bật nhận thanh toán QR', { exact: true }).check();
  await page.getByRole('button', { name: 'Lưu cấu hình QR', exact: true }).click();
  await expect(page.getByText('Đã lưu cấu hình QR', { exact: true })).toBeVisible();
  const csrf = (await page.context().cookies()).find((cookie) => cookie.name === 'cg_csrf')!.value;
  const username = `topup_${Date.now()}`;
  const password = 'Self_Topup_Strong!2026';
  const created = await page.request.post('/api/v1/customers', {
    headers: { 'X-CSRF-Token': csrf },
    data: {
      displayName: `Khách ${username}`,
      citizenId: Date.now().toString().slice(-12),
      account: { username, password },
    },
  });
  expect(created.status()).toBe(201);
  const floor = await (await page.request.get('/api/v1/floor-plan')).json();
  const station = floor.zones
    .flatMap((zone: { stations: object[] }) => zone.stations)
    .find(
      (s: { session: unknown; maintenanceStatus: string }) => !s.session && s.maintenanceStatus === 'NORMAL',
    );
  const context = await browser.newContext({ baseURL: 'http://localhost:5174', locale: 'vi-VN' });
  const customer = await context.newPage();
  let sessionId: string | undefined;
  try {
    await context.addInitScript(() => localStorage.setItem('cg-theme', 'dark'));
    await customer.goto('/login');
    await customer.getByLabel('Tên đăng nhập').fill(username);
    await customer.getByLabel('Mật khẩu', { exact: true }).fill(password);
    await customer.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(
      customer.getByRole('heading', { name: 'Phòng máy 3D', exact: true }),
    ).toBeVisible();
    await customer.getByRole('button', { name: `Đi đến máy ${station.code}`, exact: true }).click();
    const wallet = customer.locator('[aria-label="Số dư trước khi chơi"]');
    await expect(wallet).toContainText('0 ₫', { timeout: 20_000 });
    await wallet.getByRole('button', { name: 'Nạp tiền', exact: true }).click();
    await customer.getByRole('button', { name: 'Tạo QR nạp tiền', exact: true }).click();
    const qr = customer.getByRole('dialog', { name: 'Nạp tiền bằng QR', exact: true });
    await expect(qr.getByRole('img', { name: 'Mã QR chuyển 50.000 ₫', exact: true })).toBeVisible();
    await expect(qr.getByRole('button', { name: 'Xác nhận nhận tiền', exact: true })).toHaveCount(0);
    const pending = await (await customer.request.get('/api/v1/me/top-ups')).json();
    expect(pending.items).toHaveLength(1);
    const transfer = pending.items[0];
    expect((await (await customer.request.get('/api/v1/me')).json()).walletBalanceVnd).toBe(0);
    mkdirSync('../../tmp', { recursive: true });
    await customer.screenshot({ path: '../../tmp/customer-topup-qr.png', fullPage: true });
    await customer.reload();
    await wallet.getByRole('button', { name: 'Nạp tiền', exact: true }).click();
    await customer.getByRole('button', { name: `Xem yêu cầu ${transfer.reference}`, exact: true }).click();
    await expect(qr.getByRole('img')).toBeVisible();
    expect((await (await customer.request.get('/api/v1/me/top-ups')).json()).total).toBe(1);

    await page.getByRole('button', { name: 'Làm mới giao dịch QR', exact: true }).click();
    const row = page.getByRole('row').filter({ hasText: transfer.reference });
    await row.getByRole('button', { name: 'Xem giao dịch', exact: true }).click();
    const counter = page.getByRole('dialog', { name: 'Thanh toán chuyển khoản QR', exact: true });
    await counter.getByLabel('Mã giao dịch trên ngân hàng', { exact: true }).fill(`FTSELF-${Date.now()}`);
    await counter.getByRole('checkbox', { name: /Đã kiểm tra ngân hàng và nhận đủ/ }).check();
    await counter.getByRole('button', { name: 'Xác nhận nhận tiền', exact: true }).click();
    await expect(counter.getByText('Đã xác nhận nhận tiền', { exact: true })).toBeVisible();
    await expect(qr.getByText('Nạp tiền thành công', { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(wallet).toContainText('50.000 ₫');
    await expect(qr.getByRole('img')).toHaveCount(0);
    await qr.getByRole('button', { name: 'Đóng', exact: true }).click();

    await customer.getByRole('button', { name: 'Bắt đầu sử dụng máy', exact: true }).click();
    await expect(
      customer.getByRole('button', { name: 'Đăng xuất & kết thúc phiên', exact: true }),
    ).toBeVisible();
    const current = await (await customer.request.get('/api/v1/client/current')).json();
    sessionId = current.sessionId;
    expect(current.walletBalanceVnd).toBe(50_000);
    await customer.getByRole('button', { name: 'Nạp tiền', exact: true }).click();
    await customer.getByRole('button', { name: '20.000 ₫', exact: true }).click();
    await customer.getByRole('button', { name: 'Tạo QR nạp tiền', exact: true }).click();
    await expect(customer.getByRole('img', { name: 'Mã QR chuyển 20.000 ₫', exact: true })).toBeVisible();
    await customer.setViewportSize({ width: 390, height: 844 });
    expect(await customer.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await customer.screenshot({ path: '../../tmp/customer-topup-mobile.png', fullPage: true });
    expect((await (await customer.request.get('/api/v1/me')).json()).walletBalanceVnd).toBe(50_000);
    expect((await (await customer.request.get('/api/v1/me/top-ups')).json()).total).toBe(2);
  } finally {
    if (sessionId)
      await page.request.post(`/api/v1/gaming-sessions/${sessionId}/end`, {
        headers: { 'X-CSRF-Token': csrf, 'Idempotency-Key': randomUUID() },
        data: { paymentMethod: 'DEFERRED' },
      });
    await context.close();
  }
});
