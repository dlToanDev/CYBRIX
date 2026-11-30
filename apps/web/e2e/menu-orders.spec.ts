import { expect, test, type Browser, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import seed from './seed.json' with { type: 'json' };

const password = 'Menu_Order_Strong!2026';
const photo = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAFAAAAAyCAIAAABET8urAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAlUlEQVRoge3XQREAMQhDUbx9dZVaF6uiw2HfDAIggSTMPf2qZr0DA4fhrHRuOKIVlWZLd9skBY8krUTLZOk8D/mWzr5hsKVeQDDrkGO4pxDMOuQYDsNZ6dxwRCsqzZbuD2rWOzBwGM5K54YjWlFptnS3TVLwSNJKtEyWzvOQb+nsGwZb6gUEsw45hnsKwaxDjuGeQvABGMatp/VpQ48AAAAASUVORK5CYII=',
  'base64',
);
const replacementPhoto = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAFAAAAAyCAIAAABET8urAAAACXBIWXMAAAPoAAAD6AG1e1JrAAAAlUlEQVRoge3XQREAMQhDUSxV3NdQ26uiw2HfDAIggSTMuf2qZr0DA4fhrHRuOKIVlWZLZ9skBY8krUTLZOk8D/mW7r5hsKVeQDDrkGO4pxDMOuQYDsNZ6dxwRCsqzZbOD2rWOzBwGM5K54YjWlFptnS2TVLwSNJKtEyWzvOQb+nuGwZb6gUEsw45hnsKwaxDjuGeQvABJ5xgL5XdDisAAAAASUVORK5CYII=',
  'base64',
);
async function setup(page: Page, browser: Browser) {
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill('staff1');
  await page.getByLabel('Mật khẩu', { exact: true }).fill(seed.SEED_STAFF_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
  const csrf = (await page.context().cookies()).find((c) => c.name === 'cg_csrf')!.value;
  const username = `food_${Date.now()}`;
  const response = await page.request.post('/api/v1/customers', {
    headers: { 'X-CSRF-Token': csrf },
    data: {
      displayName: `Khách ${username}`,
      citizenId: Date.now().toString().slice(-12),
      account: { username, password },
    },
  });
  expect(response.status()).toBe(201);
  const customer = await response.json();
  const funded = await page.request.post(`/api/v1/wallets/${customer.id}/top-ups`, {
    headers: { 'X-CSRF-Token': csrf, 'Idempotency-Key': randomUUID() },
    data: { amountVnd: 50_000, method: 'CASH', cashReceivedConfirmed: true },
  });
  expect(funded.status()).toBe(201);
  const floor = await (await page.request.get('/api/v1/floor-plan')).json();
  const stations: { code: string; session: unknown; maintenanceStatus: string }[] = floor.zones.flatMap(
    (z: { stations: object[] }) => z.stations,
  );
  const station = stations.find(
    (s) => !s.session && s.maintenanceStatus === 'NORMAL' && !['PC-08', 'PC-09'].includes(s.code),
  )!;
  const context = await browser.newContext({ baseURL: 'http://localhost:5174', locale: 'vi-VN' });
  const client = await context.newPage();
  await client.goto(`/client?station=${station.code}`);
  await client.getByLabel('Tên đăng nhập').fill(username);
  await client.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await client.getByRole('button', { name: 'Đăng nhập vào máy', exact: true }).click();
  await expect(client.getByRole('button', { name: 'Gọi món', exact: true })).toBeVisible();
  const state = await (await client.request.get('/api/v1/client/current')).json();
  return { client, context, csrf, state, customer, station };
}

test('staff manages menu; customer cart survives chat switching and orders move through service and cash receipt', async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000);
  const p = await setup(page, browser);
  try {
    await page.goto('/menu');
    await page.getByRole('button', { name: 'Thêm món', exact: true }).click();
    const name = `Bánh mì ${Date.now()}`;
    await page.getByLabel('Mã món').fill(`BM${Date.now().toString(36)}`.toUpperCase());
    await page.getByLabel('Tên món', { exact: true }).fill(name);
    await page.getByLabel('Giá bán (VND)').fill('22000');
    await page.getByLabel('Mô tả món').fill('Bánh mì nóng, giao đến máy của bạn.');
    await page
      .getByLabel('Ảnh món', { exact: true })
      .setInputFiles({ name: 'meal.png', mimeType: 'image/png', buffer: photo });
    await expect(page.getByRole('dialog').getByRole('img', { name: `Ảnh ${name}` })).toBeVisible();
    await page.getByRole('button', { name: 'Lưu món' }).click();
    await expect(page.getByRole('article', { name: `Quản lý món ${name}` })).toBeVisible();
    const managedItem = page.getByRole('article', { name: `Quản lý món ${name}`, exact: true });
    await expect(managedItem.getByRole('img')).toBeVisible();
    const initialPhotoUrl = await managedItem.getByRole('img').getAttribute('src');
    await page.reload();
    await managedItem.getByRole('button', { name: 'Sửa món' }).click();
    await page
      .getByLabel('Ảnh món', { exact: true })
      .setInputFiles({ name: 'new-meal.png', mimeType: 'image/png', buffer: replacementPhoto });
    await page.getByRole('button', { name: 'Lưu món' }).click();
    await expect(managedItem.getByRole('img')).not.toHaveAttribute('src', initialPhotoUrl!);

    await p.client.getByRole('button', { name: 'Gọi món', exact: true }).click();
    const customerPhoto = p.client
      .getByRole('article', { name: `Món ${name}`, exact: true })
      .getByRole('img');
    await expect(customerPhoto).toBeVisible();
    await expect
      .poll(() => customerPhoto.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0))
      .toBe(true);
    await p.client.getByRole('button', { name: `Thêm ${name}`, exact: true }).click();
    await p.client.getByRole('button', { name: `Tăng ${name}`, exact: true }).click();
    await p.client.getByRole('button', { name: 'Trò chuyện với quầy' }).click();
    await expect(p.client.getByLabel('Nội dung tin nhắn')).toBeVisible();
    await p.client.getByRole('button', { name: 'Gọi món', exact: true }).click();
    await expect(p.client.getByLabel(`Số lượng ${name}`)).toHaveText('2');
    await p.client.getByRole('button', { name: 'Nước uống', exact: true }).click();
    await p.client.getByRole('button', { name: 'Thêm Cà phê sữa đá', exact: true }).click();
    await p.client.getByLabel('Ghi chú gọi món').fill('Không cay, cà phê ít đá');
    await p.client.getByRole('button', { name: 'Gửi đơn đến quầy' }).click();
    await expect(p.client.getByText(/Đã gửi đơn OD-/)).toBeVisible();
    const order = (await (await p.client.request.get(`/api/v1/orders?sessionId=${p.state.sessionId}`)).json())
      .items[0];
    expect(order.totalVnd).toBe(64_000);
    await expect(page.getByRole('link', { name: /đơn gọi món chờ nhận/ })).toBeVisible({ timeout: 8000 });
    await page.getByRole('link', { name: /đơn gọi món chờ nhận/ }).click();
    const staffOrder = page.getByRole('article', { name: `Đơn ${order.code}`, exact: true });
    const clientOrder = p.client.getByRole('article', { name: `Đơn ${order.code}`, exact: true });
    await expect(staffOrder).toContainText(p.station.code);
    await expect(staffOrder).toContainText('Không cay, cà phê ít đá');
    await staffOrder.getByRole('button', { name: 'Nhận đơn', exact: true }).click();
    await expect(clientOrder.getByRole('button', { name: 'Hủy đơn' })).toHaveCount(0, { timeout: 8000 });
    await staffOrder.getByRole('button', { name: 'Bắt đầu chuẩn bị' }).click();
    await expect(staffOrder).toContainText('Đang chuẩn bị');
    await staffOrder.getByRole('button', { name: 'Sẵn sàng giao', exact: true }).click();
    await staffOrder.getByRole('button', { name: 'Đã giao món', exact: true }).click();
    await staffOrder.getByRole('button', { name: 'Xác nhận thu tiền' }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Đã thu/ })
      .click();
    await expect(staffOrder).toContainText('Đã thu tiền mặt');
    await expect(clientOrder).toContainText('Đã thu tiền mặt', { timeout: 8000 });
    const current = await (await p.client.request.get('/api/v1/client/current')).json();
    expect(current.walletBalanceVnd).toBe(50_000);

    mkdirSync('../../tmp', { recursive: true });
    await page.screenshot({ path: '../../tmp/orders-counter.png', fullPage: true });
    await p.client.screenshot({ path: '../../tmp/menu-client.png', fullPage: true });
    await p.client.setViewportSize({ width: 390, height: 844 });
    expect(await p.client.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
      true,
    );
    await p.client.screenshot({ path: '../../tmp/menu-client-mobile.png', fullPage: true });

    await p.client.getByRole('button', { name: 'Thêm Cà phê sữa đá', exact: true }).click();
    const [secondResponse] = await Promise.all([
      p.client.waitForResponse((r) => r.url().endsWith('/api/v1/orders') && r.request().method() === 'POST'),
      p.client.getByRole('button', { name: 'Gửi đơn đến quầy' }).click(),
    ]);
    expect(secondResponse.status()).toBe(201);
    const second = await secondResponse.json();
    const secondCard = p.client.getByRole('article', { name: `Đơn ${second.code}`, exact: true });
    await secondCard.getByRole('button', { name: 'Hủy đơn' }).click();
    await p.client.getByLabel('Lý do hủy đơn').fill('Đã đủ món');
    await p.client.getByRole('button', { name: 'Xác nhận hủy đơn' }).click();
    await expect(secondCard).toContainText('Đã hủy');
    await expect(page.getByRole('article', { name: `Đơn ${second.code}`, exact: true })).toContainText(
      'Đã hủy',
      { timeout: 8000 },
    );
    await page.goto('/menu');
    await managedItem.getByRole('button', { name: 'Sửa món' }).click();
    await page.getByRole('button', { name: 'Gỡ ảnh' }).click();
    await page.getByRole('button', { name: 'Lưu món' }).click();
    await expect(managedItem.getByRole('img')).toHaveCount(0);
    await page.reload();
    await expect(managedItem.getByRole('img')).toHaveCount(0);
  } finally {
    await page.request.post(`/api/v1/gaming-sessions/${p.state.sessionId}/end`, {
      headers: { 'X-CSRF-Token': p.csrf, 'Idempotency-Key': randomUUID() },
      data: { paymentMethod: 'DEFERRED' },
    });
    await p.context.close();
  }
});

test('a price change cannot silently charge a stale cart and staff can mark a dish sold out', async ({
  page,
  browser,
}) => {
  const p = await setup(page, browser);
  try {
    const name = `Nước thử ${Date.now()}`;
    const created = await page.request.post('/api/v1/menu', {
      headers: { 'X-CSRF-Token': p.csrf },
      data: { code: `NT${Date.now().toString(36)}`.toUpperCase(), name, category: 'DRINK', priceVnd: 10_000 },
    });
    expect(created.status()).toBe(201);
    const item = await created.json();
    await p.client.getByRole('button', { name: 'Gọi món', exact: true }).click();
    await p.client.getByRole('button', { name: `Thêm ${name}`, exact: true }).click();
    const updated = await page.request.patch(`/api/v1/menu/${item.id}`, {
      headers: { 'X-CSRF-Token': p.csrf },
      data: { code: item.code, name, category: 'DRINK', priceVnd: 12_000, version: 0 },
    });
    expect(updated.status()).toBe(200);
    await p.client.getByRole('button', { name: 'Gửi đơn đến quầy' }).click();
    await expect(p.client.getByRole('alert')).toContainText('đã thay đổi');
    expect(
      (await (await p.client.request.get(`/api/v1/orders?sessionId=${p.state.sessionId}`)).json()).total,
    ).toBe(0);
    await page.goto('/menu');
    const card = page.getByRole('article', { name: `Quản lý món ${name}`, exact: true });
    await card.getByRole('button', { name: 'Báo hết món' }).click();
    await expect(card).toContainText('Tạm hết món');
    await p.client.reload();
    await p.client.getByRole('button', { name: 'Gọi món', exact: true }).click();
    await expect(p.client.getByRole('button', { name: `Thêm ${name}`, exact: true })).toBeDisabled();
  } finally {
    await page.request.post(`/api/v1/gaming-sessions/${p.state.sessionId}/end`, {
      headers: { 'X-CSRF-Token': p.csrf, 'Idempotency-Key': randomUUID() },
      data: { paymentMethod: 'DEFERRED' },
    });
    await p.context.close();
  }
});
