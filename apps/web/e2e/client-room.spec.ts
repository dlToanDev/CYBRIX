import { expect, test } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import seed from './seed.json' with { type: 'json' };

test('an admin with a remembered machine sees the room first, selects a machine, then explicitly logs out to enter customer credentials', async ({
  page,
}) => {
  test.setTimeout(45_000);
  expect(
    (
      await page.request.post('/api/v1/auth/login', {
        data: { username: 'admin', password: seed.SEED_ADMIN_PASSWORD },
      })
    ).status(),
  ).toBe(200);
  await page.addInitScript(() => localStorage.setItem('cybrix-client-station', 'PC-10'));
  await page.goto('/client');
  await expect(page.getByRole('heading', { name: 'Phòng máy 3D', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Máy PC-10', exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Tên đăng nhập', { exact: true })).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: 'Đăng nhập bằng tài khoản khách', exact: true }),
  ).toHaveCount(0);
  const preview = await (await page.request.get('/api/v1/client/room')).json();
  const zone = preview.zones.find((z: { code: string }) => z.code === 'STD');
  const station = [...zone.stations].reverse().find((s: { available: boolean }) => s.available);
  expect((await (await page.request.get('/api/v1/auth/me')).json()).user.role).toBe('ADMIN');
  mkdirSync('../../tmp', { recursive: true });
  await page.screenshot({ path: '../../tmp/client-room-admin.png', fullPage: true });
  await page.getByRole('button', { name: `Đi đến máy ${station.code}`, exact: true }).click();
  await expect(page.getByRole('heading', { name: `Máy ${station.code}`, exact: true })).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText(`Bạn đã chọn ${station.code}.`, { exact: true })).toBeVisible();
  expect((await (await page.request.get('/api/v1/auth/me')).json()).user.role).toBe('ADMIN');
  await page.getByRole('button', { name: 'Đăng xuất quản lý để đăng nhập khách', exact: true }).click();
  await expect(page.getByLabel('Tên đăng nhập', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Đăng nhập vào máy', exact: true })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/client\\?station=${station.code}$`));
  expect((await page.request.get('/api/v1/auth/me')).status()).toBe(401);
});

test('walks through the real 3D room to choose a machine before entering credentials, then opens that exact session', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  expect(
    (
      await page.request.post('/api/v1/auth/login', {
        data: { username: 'admin', password: seed.SEED_ADMIN_PASSWORD },
      })
    ).status(),
  ).toBe(200);
  const csrf = (await page.context().cookies()).find((c) => c.name === 'cg_csrf')!.value;
  const username = `room_${Date.now()}`;
  const password = 'Room_Play_Strong!2026';
  const created = await page.request.post('/api/v1/customers', {
    headers: { 'X-CSRF-Token': csrf },
    data: {
      displayName: 'Khách phòng 3D',
      citizenId: Date.now().toString().slice(-12),
      account: { username, password },
    },
  });
  expect(created.status()).toBe(201);
  const customer = await created.json();
  expect(
    (
      await page.request.post(`/api/v1/wallets/${customer.id}/top-ups`, {
        headers: { 'X-CSRF-Token': csrf, 'Idempotency-Key': randomUUID() },
        data: { amountVnd: 50_000, method: 'CASH', cashReceivedConfirmed: true },
      })
    ).status(),
  ).toBe(201);
  const floor = await (await page.request.get('/api/v1/floor-plan')).json();
  const zone = floor.zones.find((z: { code: string }) => z.code === 'STD');
  const station = zone.stations.find(
    (s: { session: unknown; maintenanceStatus: string }) => !s.session && s.maintenanceStatus === 'NORMAL',
  );
  const maintenance = zone.stations.find(
    (s: { id: string; session: unknown; maintenanceStatus: string }) =>
      s.id !== station.id && !s.session && s.maintenanceStatus === 'NORMAL',
  );
  expect(
    (
      await page.request.post(`/api/v1/stations/${maintenance.id}/maintenance`, {
        headers: { 'X-CSRF-Token': csrf },
        data: { status: 'MAINTENANCE', reason: 'Kiểm thử phòng 3D' },
      })
    ).status(),
  ).toBe(200);
  const context = await browser.newContext({
    baseURL: 'http://localhost:5174',
    locale: 'vi-VN',
    viewport: { width: 1440, height: 1000 },
  });
  const client = await context.newPage();
  const errors: string[] = [];
  client.on('pageerror', (error) => errors.push(error.message));
  const writes: string[] = [];
  client.on('request', (r) => {
    if (r.method() === 'POST' && /\/(auth\/login|client\/connect)$/.test(r.url())) writes.push(r.url());
  });
  let sessionId: string | undefined;
  try {
    await client.goto('/client');
    await expect(client.getByRole('heading', { name: 'Phòng máy 3D', exact: true })).toBeVisible();
    await expect(client.getByLabel('Tên đăng nhập', { exact: true })).toHaveCount(0);
    await expect(
      client.getByRole('button', { name: `Đi đến máy ${maintenance.code}`, exact: true }),
    ).toBeDisabled();
    const target = client.getByRole('button', { name: `Đi đến máy ${station.code}`, exact: true });
    await expect(target).toBeVisible();
    const canvas = client.locator('canvas');
    await canvas.focus();
    await client.keyboard.down('w');
    await client.waitForTimeout(250);
    await client.keyboard.up('w');
    await client.getByRole('button', { name: 'Phóng to phòng' }).click();
    await client.getByRole('button', { name: 'Đặt lại góc nhìn' }).click();
    mkdirSync('../../tmp', { recursive: true });
    await client.screenshot({ path: '../../tmp/client-room-3d.png', fullPage: true });
    await client.setViewportSize({ width: 390, height: 844 });
    expect(await client.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await client.screenshot({ path: '../../tmp/client-room-3d-mobile.png', fullPage: true });
    await client.setViewportSize({ width: 1440, height: 1000 });
    await target.click();
    await expect(client.getByRole('status')).toContainText(`Đang đi đến ${station.code}`);
    expect(writes).toHaveLength(0);
    await expect(client.getByRole('heading', { name: `Máy ${station.code}`, exact: true })).toBeVisible({
      timeout: 20_000,
    });
    expect(writes).toHaveLength(0);
    await client.getByLabel('Tên đăng nhập', { exact: true }).fill(username);
    await client.getByLabel('Mật khẩu', { exact: true }).fill('SaiMatKhau!2026');
    await client.getByRole('button', { name: 'Đăng nhập vào máy', exact: true }).click();
    await expect(client.getByRole('alert')).toContainText('Tên đăng nhập hoặc mật khẩu không đúng');
    expect(writes.filter((url) => url.endsWith('/client/connect'))).toHaveLength(0);
    await client.getByLabel('Mật khẩu', { exact: true }).fill(password);
    await client.getByRole('button', { name: 'Đăng nhập vào máy', exact: true }).click();
    await expect(client.getByRole('heading', { name: 'Chào Khách phòng 3D!', exact: true })).toBeVisible();
    const current = await (await client.request.get('/api/v1/client/current')).json();
    sessionId = current.sessionId;
    expect(current.stationCode).toBe(station.code);
    const session = await (await page.request.get(`/api/v1/gaming-sessions/${sessionId}`)).json();
    expect(session).toMatchObject({ stationId: station.id, customerId: customer.id, status: 'ACTIVE' });
    expect(errors).toEqual([]);
  } finally {
    if (sessionId)
      await page.request.post(`/api/v1/gaming-sessions/${sessionId}/end`, {
        headers: { 'X-CSRF-Token': csrf, 'Idempotency-Key': randomUUID() },
        data: { paymentMethod: 'DEFERRED' },
      });
    await page.request.post(`/api/v1/stations/${maintenance.id}/maintenance`, {
      headers: { 'X-CSRF-Token': csrf },
      data: { status: 'NORMAL' },
    });
    await context.close();
  }
});
