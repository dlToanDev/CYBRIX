import { expect, type Page, test } from '@playwright/test';
import seed from './seed.json' with { type: 'json' };

const PASSWORD = 'Welcome!23456';
const RESET_PASSWORD = 'Reset-pass-7654';
async function login(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill(username);
  await page.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
}

test('Staff issues a login, tops up the linked wallet and the customer sees only their own account', async ({
  page,
  request,
}) => {
  await login(page, 'staff1', seed.SEED_STAFF_PASSWORD);
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
  await page.goto('/customers');
  await page.getByRole('button', { name: 'Thêm khách' }).click();
  const form = page.getByRole('dialog', { name: 'Thêm khách hàng' });
  await form.getByLabel('Tên khách').fill('Khách E2E được nhân viên cấp');
  await form.getByLabel('Tên đăng nhập khách').fill('issued_browser');
  await form.getByLabel('Mật khẩu ban đầu', { exact: true }).fill(PASSWORD);
  await form.getByRole('button', { name: 'Tạo và cấp tài khoản' }).click();
  await expect(form.getByRole('alert')).toContainText('Cần nhập CCCD');
  await form.getByLabel('CCCD (bắt buộc)', { exact: true }).fill('000004000001');
  await form.getByRole('button', { name: 'Tạo và cấp tài khoản' }).click();
  const receipt = page.getByRole('dialog', { name: 'Bàn giao tài khoản khách' });
  await expect(receipt.getByTestId('issued-username')).toHaveText('issued_browser');
  await expect(receipt.getByTestId('issued-password')).toHaveText(PASSWORD);
  await receipt.getByRole('button', { name: 'Đã bàn giao' }).click();
  await page.getByLabel('Tìm theo tên hoặc số điện thoại').fill('issued_browser');
  const row = page.getByRole('row').filter({ hasText: 'issued_browser' });
  await expect(row).toContainText('Đã cấp cho khách');
  await expect(row).toContainText('••••••••0001');
  await row.getByRole('button', { name: 'Cập nhật CCCD' }).click();
  const identityDialog = page.getByRole('dialog', { name: 'CCCD khách hàng' });
  await expect(identityDialog.getByLabel('CCCD', { exact: true })).toHaveValue('000004000001');
  await identityDialog.getByLabel('CCCD', { exact: true }).fill('000004000003');
  await identityDialog.getByRole('button', { name: 'Lưu CCCD' }).click();
  await expect(identityDialog).not.toBeVisible();
  await expect(row).toContainText('••••••••0003');
  await expect(row.getByRole('button', { name: 'Cấp tài khoản', exact: true })).toHaveCount(0);
  await row.getByRole('button', { name: 'Nạp tiền' }).click();
  const topup = page.getByRole('dialog');
  await topup.getByLabel('Số tiền (VND)').fill('50.000');
  await topup.getByLabel('Đã nhận đủ tiền').check();
  await topup.getByRole('button', { name: 'Nạp tiền' }).click();
  await expect(page.getByRole('dialog')).toContainText('Số dư mới: 50.000 ₫');
  await page.getByRole('dialog').getByText('Đóng', { exact: true }).click();
  expect(
    (
      await request.post('/api/v1/auth/login', { data: { username: 'issued_browser', password: PASSWORD } })
    ).status(),
  ).toBe(200);
  await row.getByRole('button', { name: 'Chi tiết', exact: true }).click();
  const details = page.getByRole('dialog', { name: 'Chi tiết khách hàng' });
  await expect(details.getByRole('table', { name: 'Giao dịch của khách' })).toContainText('Nạp tiền');
  await expect(details.getByText('50.000 ₫', { exact: true }).first()).toBeVisible();
  await details.getByRole('button', { name: 'Đặt lại mật khẩu', exact: true }).click();
  const reset = page.getByRole('dialog', { name: 'Đặt lại mật khẩu khách' });
  await reset.getByLabel('Mật khẩu mới', { exact: true }).fill(RESET_PASSWORD);
  await reset.getByLabel('Nhập lại mật khẩu mới', { exact: true }).fill(RESET_PASSWORD);
  await reset.getByRole('button', { name: 'Đặt lại mật khẩu', exact: true }).click();
  const resetReceipt = page.getByRole('dialog', { name: 'Bàn giao mật khẩu mới' });
  await expect(resetReceipt.getByTestId('issued-password')).toHaveText(RESET_PASSWORD);
  await resetReceipt.getByRole('button', { name: 'Đã bàn giao' }).click();
  expect((await request.get('/api/v1/auth/me')).status()).toBe(401);
  expect(
    (
      await request.post('/api/v1/auth/login', { data: { username: 'issued_browser', password: PASSWORD } })
    ).status(),
  ).toBe(401);
  await page.screenshot({ path: '../../tmp/customer-account-details.png', fullPage: true });
  await details.getByRole('button', { name: 'Khóa tài khoản', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Khóa tài khoản khách' })
    .getByRole('button', { name: 'Xác nhận khóa' })
    .click();
  await details.getByRole('button', { name: 'Mở khóa tài khoản', exact: true }).click();
  await page
    .getByRole('dialog', { name: 'Mở khóa tài khoản khách' })
    .getByRole('button', { name: 'Xác nhận mở khóa' })
    .click();
  await expect(details.getByRole('button', { name: 'Khóa tài khoản', exact: true })).toBeVisible();
  await details.getByRole('button', { name: 'Đóng', exact: true }).click();
  await page.screenshot({ path: '../../tmp/customer-accounts-staff.png', fullPage: true });
  await page.getByRole('button', { name: 'Đăng xuất' }).click();

  await login(page, 'issued_browser', RESET_PASSWORD);
  await expect(page).toHaveURL(/\/client/);
  await page.goto('/member');
  await expect(page.getByRole('heading', { name: 'Tài khoản của tôi' })).toBeVisible();
  await expect(page.getByText('50.000 ₫', { exact: true })).toBeVisible();
  await expect(page.getByRole('table', { name: 'Giao dịch ví của tôi' })).toContainText('Nạp tiền');
  await expect(page.getByRole('link', { name: 'Khách hàng', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Người dùng', exact: true })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Sơ đồ phòng máy', exact: true })).toHaveCount(0);
  await page.screenshot({ path: '../../tmp/customer-account-home.png', fullPage: true });
  await page.goto('/users');
  await expect(page.getByRole('heading', { name: 'Bạn không có quyền xem trang này' })).toBeVisible();
  await page.goto('/account');
  await page.getByLabel('Mật khẩu hiện tại').fill(RESET_PASSWORD);
  await page.getByLabel('Mật khẩu mới').fill('Changed!987654');
  await page.getByRole('button', { name: 'Lưu', exact: true }).click();
  await expect(page.getByText('Đã đổi mật khẩu. Các phiên đăng nhập khác đã bị đăng xuất.')).toBeVisible();
  await page.getByRole('button', { name: 'Đăng xuất' }).click();
  await login(page, 'issued_browser', 'Changed!987654');
  await expect(page).toHaveURL(/\/client/);
  await page.goto('/member');
  await expect(page.getByRole('heading', { name: 'Tài khoản của tôi' })).toBeVisible();
});

test('Admin can issue a login for an existing walk-in profile', async ({ page, request }) => {
  await login(page, 'admin', seed.SEED_ADMIN_PASSWORD);
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
  await page.goto('/customers');
  await page.getByRole('button', { name: 'Thêm khách' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('Tên khách').fill('Khách E2E có hồ sơ trước');
  await form.getByRole('checkbox', { name: 'Tạo tài khoản chơi cho khách' }).uncheck();
  await form.getByRole('button', { name: 'Tạo', exact: true }).click();
  await expect(form).not.toBeVisible();
  await page.getByLabel('Tìm theo tên hoặc số điện thoại').fill('Khách E2E có hồ sơ trước');
  const row = page.getByRole('row').filter({ hasText: 'Khách E2E có hồ sơ trước' });
  await expect(row).toContainText('Chưa cấp tài khoản');
  await row.getByRole('button', { name: 'Cấp tài khoản', exact: true }).click();
  const grant = page.getByRole('dialog', { name: 'Cấp tài khoản khách' });
  await grant.getByLabel('Tên đăng nhập khách').fill('existing_browser');
  await grant.getByLabel('CCCD (bắt buộc)', { exact: true }).fill('000004000002');
  await grant.getByLabel('Mật khẩu ban đầu', { exact: true }).fill(PASSWORD);
  await grant.getByRole('button', { name: 'Cấp tài khoản', exact: true }).click();
  const receipt = page.getByRole('dialog', { name: 'Bàn giao tài khoản khách' });
  await expect(receipt.getByTestId('issued-username')).toHaveText('existing_browser');
  await receipt.getByRole('button', { name: 'Đã bàn giao' }).click();
  await expect(row).toContainText('existing_browser');
  const loginResponse = await request.post('/api/v1/auth/login', {
    data: { username: 'existing_browser', password: PASSWORD },
  });
  expect(loginResponse.status()).toBe(200);
  const profile = await (await request.get('/api/v1/me')).json();
  expect(profile.customer.displayName).toBe('Khách E2E có hồ sơ trước');
  expect(profile.walletBalanceVnd).toBe(0);
});
