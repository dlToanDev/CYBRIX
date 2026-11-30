import { expect, type Page, test } from '@playwright/test';
import seed from './seed.json' with { type: 'json' };

const vnd = (n: number) => `${new Intl.NumberFormat('vi-VN').format(n)} ₫`;
const parseVnd = (s: string) => Number(s.replace(/[^\d]/g, ''));

async function login(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill(username);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
}

test('Staff: tạo khách → nạp 50.000 → mở PC-08 → kết thúc WALLET → số dư = 50.000 − phí server trả', async ({ page }) => {
  await login(page, 'staff1', seed.SEED_STAFF_PASSWORD);
  const name = `Khách E2E ${Date.now()}`;

  // Tạo khách
  await page.getByRole('link', { name: 'Khách hàng', exact: true }).click();
  await page.getByRole('button', { name: 'Thêm khách' }).click();
  await page.getByRole('dialog').getByLabel('Tên khách').fill(name);
  await page.getByRole('dialog').getByRole('checkbox', { name: 'Tạo tài khoản chơi cho khách' }).uncheck();
  await page.getByRole('dialog').getByRole('button', { name: 'Tạo' }).click();
  await page.getByLabel('Tìm theo tên hoặc số điện thoại').fill(name);
  const row = page.getByRole('row').filter({ hasText: name });
  await expect(row).toBeVisible();

  // Nạp 50.000
  await row.getByRole('button', { name: 'Nạp tiền' }).click();
  const topup = page.getByRole('dialog');
  await topup.getByLabel('Số tiền (VND)').fill('50.000');
  await topup.getByLabel('Đã nhận đủ tiền').check();
  await topup.getByRole('button', { name: 'Nạp tiền' }).click();
  await expect(page.getByRole('dialog')).toContainText(`Số dư mới: ${vnd(50_000)}`);
  await page.getByRole('dialog').getByText('Đóng', { exact: true }).click();

  // Mở phiên PC-08 cho khách
  await page.getByRole('link', { name: 'Sơ đồ phòng máy' }).click();
  await page.getByRole('button', { name: /PC-08/ }).click();
  await page.getByRole('button', { name: 'Mở phiên' }).click();
  const start = page.getByRole('dialog', { name: 'Mở phiên PC-08' });
  await expect(start).toContainText(`Giá áp dụng: ${vnd(10_000)}/giờ`);
  await start.getByLabel('Tìm khách (tên hoặc số điện thoại)').fill(name);
  await start.getByLabel(new RegExp(name)).check();
  await start.getByRole('button', { name: 'Mở phiên' }).click();
  await expect(page.getByRole('button', { name: /PC-08/ })).toContainText('Phiên: Đang chơi');

  // Kết thúc bằng ví (drawer của PC-08 vẫn mở và đã cập nhật phiên)
  await page.getByRole('dialog', { name: /PC-08/ }).getByRole('button', { name: 'Kết thúc phiên' }).click();
  const endDlg = page.getByRole('dialog', { name: 'Kết thúc phiên PC-08' });
  await expect(endDlg.getByLabel('Ví khách hàng')).toBeChecked();
  await endDlg.getByRole('button', { name: 'Xác nhận' }).click();
  const result = page.getByRole('dialog', { name: 'Đã kết thúc phiên PC-08' });
  await expect(result).toContainText('Đã thanh toán');
  const total = parseVnd((await result.locator('div', { hasText: 'Tổng tiền' }).last().locator('dd').textContent()) ?? '');
  const balance = parseVnd((await result.locator('div', { hasText: 'Số dư ví' }).last().locator('dd').textContent()) ?? '');
  expect(total).toBeGreaterThanOrEqual(0);
  expect(balance).toBe(50_000 - total);
  await result.getByText('Đóng', { exact: true }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /PC-08/ })).toContainText('Phiên: Trống');

  // Danh sách khách cũng phản ánh số dư mới
  await page.getByRole('link', { name: 'Khách hàng', exact: true }).click();
  await page.getByLabel('Tìm theo tên hoặc số điện thoại').fill(name);
  await expect(page.getByRole('row').filter({ hasText: name })).toContainText(vnd(50_000 - total));
});

test('Staff không thấy nút sửa bảng giá; gọi thẳng API bằng page.request → 403', async ({ page, context }) => {
  await login(page, 'staff1', seed.SEED_STAFF_PASSWORD);
  await page.getByRole('link', { name: 'Bảng giá' }).click();
  await expect(page.getByText(`${vnd(10_000)}/giờ`).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Đổi giá' })).toHaveCount(0);

  const csrf = (await context.cookies()).find((c) => c.name === 'cg_csrf')!.value;
  const zones = await (await page.request.get('/api/v1/zones')).json();
  const res = await page.request.post('/api/v1/pricing-rules', {
    headers: { 'X-CSRF-Token': csrf },
    data: { zoneId: zones[0].id, pricePerHourVnd: 1, startsAt: new Date(Date.now() + 60_000).toISOString() },
  });
  expect(res.status()).toBe(403);
  expect((await res.json()).error.code).toBe('FORBIDDEN');
});
