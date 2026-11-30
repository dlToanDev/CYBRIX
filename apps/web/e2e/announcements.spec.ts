import { expect, test } from '@playwright/test';
import seed from './seed.json' with { type: 'json' };

test('staff schedules, enables and disables promotions; customers close them with X across reloads', async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill('staff1');
  await page.getByLabel('Mật khẩu', { exact: true }).fill(seed.SEED_STAFF_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await page.getByRole('link', { name: 'Thông báo ưu đãi', exact: true }).click();
  await page.getByRole('button', { name: 'Tạo thông báo', exact: true }).click();
  await page.getByLabel('Tiêu đề', { exact: true }).fill('Ưu đãi nạp ví cuối tuần');
  await page.getByLabel('Nội dung ưu đãi', { exact: true }).fill('Nạp 100.000đ tặng 20.000đ tại quầy.');
  // Saving with no start/end and the switch off creates a draft.
  await page.getByRole('button', { name: 'Lưu thông báo', exact: true }).click();
  await expect(page.getByText('Đã tắt', { exact: true })).toBeVisible();

  const context = await browser.newContext({
    baseURL: 'http://localhost:5174',
    locale: 'vi-VN',
    timezoneId: 'America/New_York',
  });
  const customer = await context.newPage();
  try {
    await customer.goto('/login');
    await customer.getByLabel('Tên đăng nhập').fill('customer01');
    await customer.getByLabel('Mật khẩu', { exact: true }).fill(seed.SEED_CUSTOMER_PASSWORD);
    await customer.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(customer.getByRole('heading', { name: 'Phòng máy 3D' })).toBeVisible();
    await expect(customer.getByRole('dialog')).toHaveCount(0);
    await page.getByRole('button', { name: 'Bật Ưu đãi nạp ví cuối tuần', exact: true }).click();
    const popup = customer.getByRole('dialog', { name: 'Ưu đãi nạp ví cuối tuần', exact: true });
    await expect(popup).toBeVisible({ timeout: 10_000 });
    await expect(popup).toContainText('Nạp 100.000đ tặng 20.000đ tại quầy.');
    await customer.keyboard.press('Escape');
    await expect(popup).toBeVisible();
    await customer.reload();
    await expect(popup).toBeVisible();
    await popup.getByRole('button', { name: 'Đóng thông báo ưu đãi', exact: true }).click();
    await expect(popup).toHaveCount(0);
    await customer.reload();
    await expect(customer.getByRole('heading', { name: 'Phòng máy 3D' })).toBeVisible();
    await expect(popup).toHaveCount(0);

    await page.getByRole('button', { name: 'Sửa Ưu đãi nạp ví cuối tuần', exact: true }).click();
    await page.getByLabel('Bắt đầu (giờ Việt Nam)', { exact: true }).fill('2099-11-27T10:00');
    await page.getByLabel('Kết thúc (giờ Việt Nam)', { exact: true }).fill('2099-11-28T22:00');
    await page.getByRole('button', { name: 'Lưu thông báo', exact: true }).click();
    await expect(page.getByText('Đã lên lịch', { exact: true })).toBeVisible();
    await expect(page.getByText('27/11/2099 10:00', { exact: true })).toBeVisible();
    await expect
      .poll(async () => (await (await customer.request.get('/api/v1/announcements/active')).json()).length)
      .toBe(0);

    await page.getByRole('button', { name: 'Sửa Ưu đãi nạp ví cuối tuần', exact: true }).click();
    await page.getByLabel('Bắt đầu (giờ Việt Nam)', { exact: true }).fill('');
    await page.getByLabel('Kết thúc (giờ Việt Nam)', { exact: true }).fill('');
    await page.getByRole('button', { name: 'Lưu thông báo', exact: true }).click();
    // The popup also appears at /client, without requiring a running gaming session.
    await customer.goto('/client');
    await expect(popup).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Tắt Ưu đãi nạp ví cuối tuần', exact: true }).click();
    await expect(popup).toHaveCount(0, { timeout: 10_000 });
  } finally {
    // Keep subsequent customer scenarios free of this campaign even after a failure.
    const response = await page.request.get('/api/v1/announcements');
    if (response.ok()) {
      const items = await response.json();
      const item = items.find((n: { title: string }) => n.title === 'Ưu đãi nạp ví cuối tuần');
      const csrf = (await page.context().cookies()).find((cookie) => cookie.name === 'cg_csrf')?.value;
      if (item?.enabled && csrf) {
        await page.request.patch(`/api/v1/announcements/${item.id}/enabled`, {
          headers: { 'X-CSRF-Token': csrf },
          data: { enabled: false, version: item.version },
        });
      }
    }
    await context.close();
  }
});
