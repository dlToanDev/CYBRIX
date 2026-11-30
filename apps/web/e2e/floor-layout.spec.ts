import { expect, test } from '@playwright/test';
import seed from './seed.json' with { type: 'json' };

test('Admin creates a room and machines, drags positions, saves and reloads the physical layout', async ({
  page,
}) => {
  const pageErrors: string[] = [];
  page.on('pageerror', (error) => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/login');
  await page.screenshot({ path: '../../tmp/ui-login.png', fullPage: true });
  await page.getByLabel('Tên đăng nhập').fill('admin');
  await page.getByLabel('Mật khẩu', { exact: true }).fill(seed.SEED_ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
  const csrf = (await page.context().cookies()).find((c) => c.name === 'cg_csrf')!.value;
  const initialStations = await (await page.request.get('/api/v1/stations')).json();
  for (const code of ['PC-01', 'PC-02']) {
    const station = initialStations.find((s: { code: string }) => s.code === code);
    const opened = await page.request.post('/api/v1/gaming-sessions', {
      headers: { 'X-CSRF-Token': csrf },
      data: { stationId: station.id, customerId: null },
    });
    expect(opened.status()).toBe(201);
  }
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tình trạng phòng máy' })).toBeVisible();
  await page.screenshot({ path: '../../tmp/ui-dashboard-light.png', fullPage: true });
  await page.getByRole('button', { name: 'Chuyển sang chế độ tối' }).click();
  await page.screenshot({ path: '../../tmp/ui-dashboard-dark.png', fullPage: true });
  await page.getByRole('button', { name: 'Chuyển sang chế độ sáng' }).click();
  await page.goto('/floor');
  await expect(page.getByRole('button', { name: /PC-01/ })).toBeVisible();
  await page.getByLabel('Tìm máy / khách hàng').fill('PC-01');
  await expect(page.getByRole('button', { name: /PC-01/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /PC-02/ })).toHaveCount(0);
  await page.getByLabel('Tìm máy / khách hàng').clear();
  await page.screenshot({ path: '../../tmp/ui-floor-light.png', fullPage: true });
  await page.getByRole('button', { name: 'Chuyển sang chế độ tối' }).click();
  await page.screenshot({ path: '../../tmp/ui-floor-dark.png', fullPage: true });
  await page.getByRole('button', { name: 'Chuyển sang chế độ sáng' }).click();

  await page.getByRole('button', { name: 'Thêm phòng/khu' }).click();
  await page.getByLabel('Mã phòng/khu').fill('LAB-NEW');
  await page.getByLabel('Tên phòng/khu').fill('Phòng máy tự bố trí');
  await page.screenshot({ path: '../../tmp/ui-room-setup.png', fullPage: true });
  await page.getByRole('button', { name: 'Tạo phòng/khu' }).click();
  await expect(page.getByRole('heading', { name: 'Phòng máy tự bố trí (LAB-NEW)' })).toBeVisible();
  const room = (await (await page.request.get('/api/v1/zones')).json()).find(
    (z: { code: string }) => z.code === 'LAB-NEW',
  );
  await page.getByLabel('Khu', { exact: true }).selectOption(room.id);

  await page.getByRole('button', { name: 'Thêm hàng loạt máy' }).click();
  await page.getByLabel('Tiền tố mã máy').fill('LABPC');
  await expect(page.getByLabel('Số bắt đầu')).toHaveValue('1');
  await page.getByLabel('Số lượng máy').fill('3');
  await page.getByRole('button', { name: 'Tạo máy và ghế' }).click();
  await expect(page.getByRole('button', { name: /LABPC-01/ })).toBeVisible();

  await page.getByRole('button', { name: 'Bố trí LAB-NEW' }).click();
  await page.getByLabel('Số cột').fill('4');
  await page.getByLabel('Số hàng').fill('2');
  await page
    .getByRole('button', { name: 'Hàng 1, cột 1: LABPC-01' })
    .dragTo(page.getByRole('button', { name: 'Hàng 2, cột 4: Ô trống' }));
  await expect(page.getByRole('button', { name: 'Hàng 2, cột 4: LABPC-01' })).toBeVisible();
  await page.getByRole('button', { name: 'Hàng 1, cột 2: LABPC-02' }).click();
  await page.getByRole('button', { name: 'Hàng 2, cột 1: Ô trống' }).click();
  await page.getByRole('button', { name: 'Lưu bố trí' }).click();
  await expect(page.getByRole('button', { name: 'Bố trí LAB-NEW' })).toBeVisible();

  await page.reload();
  await page.getByLabel('Khu', { exact: true }).selectOption(room.id);
  await page.getByRole('button', { name: 'Bố trí LAB-NEW' }).click();
  await expect(page.getByRole('button', { name: 'Hàng 2, cột 4: LABPC-01' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hàng 2, cột 1: LABPC-02' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hàng 1, cột 1: Ô trống' })).toBeVisible();
  await page.screenshot({ path: '../../tmp/floor-layout-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Hủy bố trí' }).click();
  await page.getByLabel('Trạng thái phiên').selectOption('MAINTENANCE');
  await expect(page.getByText('Không có máy nào khớp bộ lọc')).toBeVisible();
  await page.getByLabel('Trạng thái phiên').selectOption('');
  await expect(page.getByRole('button', { name: /LABPC-01/ })).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.getByRole('button', { name: 'Bố trí LAB-NEW' }).click();
  await page.getByRole('button', { name: 'Hàng 2, cột 1: LABPC-02' }).click();
  await page.getByRole('button', { name: 'Hàng 1, cột 1: Ô trống' }).click();
  await expect(page.getByRole('button', { name: 'Hàng 1, cột 1: LABPC-02' })).toBeVisible();
  await page.screenshot({ path: '../../tmp/floor-layout-mobile.png', fullPage: true });
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto('/stations');
  await expect(page.getByRole('table', { name: 'Danh sách máy' })).toBeVisible();
  await page.screenshot({ path: '../../tmp/ui-stations.png', fullPage: true });
  expect(pageErrors).toEqual([]);
});
