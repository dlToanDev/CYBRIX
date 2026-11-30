import { expect, type Page, test } from '@playwright/test';
import seed from './seed.json' with { type: 'json' };

async function login(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill(username);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
}

test('sai mật khẩu → thông báo chung, vẫn ở trang đăng nhập', async ({ page }) => {
  await login(page, 'admin', 'wrong-password-x');
  await expect(page.getByRole('alert')).toHaveText('Tên đăng nhập hoặc mật khẩu không đúng');
  await expect(page).toHaveURL(/\/login$/);
});

test('chưa đăng nhập vào /users → chuyển về /login', async ({ page }) => {
  await page.goto('/users');
  await expect(page).toHaveURL(/\/login$/);
});

test('Admin: đăng nhập → tạo nhân viên → khóa qua hộp xác nhận → đăng xuất', async ({ page }) => {
  await login(page, 'admin', seed.SEED_ADMIN_PASSWORD);
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
  await page.getByRole('link', { name: 'Người dùng' }).click();
  await expect(page.getByRole('cell', { name: 'staff1' })).toBeVisible();

  const username = `pw${Date.now().toString().slice(-8)}`;
  await page.getByRole('button', { name: 'Tạo tài khoản' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Tên đăng nhập').fill(username);
  await dialog.getByLabel('Mật khẩu', { exact: true }).fill('Playwright-pass-1');
  await dialog.getByRole('button', { name: 'Tạo' }).click();
  const row = page.getByRole('row').filter({ has: page.getByRole('cell', { name: username, exact: true }) });
  await expect(row).toBeVisible();

  await row.getByRole('button', { name: 'Khóa' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Xác nhận' }).click();
  await expect(row.getByText('Đã khóa')).toBeVisible();

  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/users');
  await expect(page).toHaveURL(/\/login$/);
});

test('Staff: không thấy menu "Người dùng"; mở /users trực tiếp → báo không có quyền', async ({ page }) => {
  await login(page, 'staff1', seed.SEED_STAFF_PASSWORD);
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Người dùng' })).toHaveCount(0);
  await page.goto('/users');
  await expect(page.getByRole('heading', { name: 'Bạn không có quyền xem trang này' })).toBeVisible();
});
