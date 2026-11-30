import { expect, test, type Browser, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import seed from './seed.json' with { type: 'json' };

declare global {
  interface Window {
    testChatEvents: { sessionId: string }[];
    testChatErrors: number;
    testChatCloses: number;
  }
}
const password = 'Client_Play_Strong!2026';
async function observeChat(page: Page) {
  await page.addInitScript(() => {
    window.testChatEvents = [];
    window.testChatErrors = 0;
    window.testChatCloses = 0;
    const Original = window.EventSource;
    window.EventSource = class extends Original {
      close() {
        if (this.url.endsWith('/chat/stream')) window.testChatCloses++;
        super.close();
      }
      constructor(url: string | URL, init?: EventSourceInit) {
        super(url, init);
        if (String(url).endsWith('/chat/stream')) {
          this.addEventListener('chat.updated', (event) => {
            window.testChatEvents.push(JSON.parse((event as MessageEvent).data));
          });
          this.addEventListener('error', () => {
            window.testChatErrors++;
          });
        }
      }
    };
  });
}
async function loginStaff(page: Page) {
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill('staff1');
  await page.getByLabel('Mật khẩu', { exact: true }).fill(seed.SEED_STAFF_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
}
async function setup(page: Page, browser: Browser) {
  await loginStaff(page);
  const csrf = (await page.context().cookies()).find((c) => c.name === 'cg_csrf')!.value;
  const username = `play_${Date.now()}`;
  const customer = await page.request.post('/api/v1/customers', {
    headers: { 'X-CSRF-Token': csrf },
    data: {
      displayName: `Khách ${username}`,
      citizenId: Date.now().toString().slice(-12),
      account: { username, password },
    },
  });
  expect(customer.status()).toBe(201);
  const created = await customer.json();
  const topup = await page.request.post(`/api/v1/wallets/${created.id}/top-ups`, {
    headers: { 'X-CSRF-Token': csrf, 'Idempotency-Key': randomUUID() },
    data: { amountVnd: 50_000, method: 'CASH', cashReceivedConfirmed: true },
  });
  expect(topup.status()).toBe(201);
  const floor = await (await page.request.get('/api/v1/floor-plan')).json();
  const stations: { code: string; session: unknown; maintenanceStatus: string }[] = floor.zones.flatMap(
    (z: { stations: object[] }) => z.stations,
  );
  const station = stations.find(
    (s) => !s.session && s.maintenanceStatus === 'NORMAL' && !['PC-08', 'PC-09'].includes(s.code),
  )!;
  const context = await browser.newContext({ baseURL: 'http://localhost:5174', locale: 'vi-VN' });
  const client = await context.newPage();
  await observeChat(client);
  await client.goto(`/client?station=${station.code}`);
  await client.getByLabel('Tên đăng nhập').fill(username);
  await client.getByLabel('Mật khẩu', { exact: true }).fill(password);
  await client.getByRole('button', { name: 'Đăng nhập vào máy', exact: true }).click();
  await expect(client.getByRole('button', { name: 'Đăng xuất & kết thúc phiên' })).toBeVisible();
  await client.getByRole('button', { name: 'Trò chuyện với quầy', exact: true }).click();
  await expect(client.getByLabel('Nội dung tin nhắn')).toBeEnabled();
  const state = await (await client.request.get('/api/v1/client/current')).json();
  return { client, context, created, station, state, csrf, username };
}

test('chat composer stays in view on desktop and mobile, preserves drafts across tabs, and sends with Enter', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const p = await setup(page, browser);
  const errors: string[] = [];
  p.client.on('pageerror', (error) => errors.push(error.message));
  try {
    await p.client.setViewportSize({ width: 1280, height: 720 });
    const input = p.client.getByLabel('Nội dung tin nhắn');
    const send = p.client.getByRole('button', { name: 'Gửi tin nhắn', exact: true });
    await expect(input).toBeInViewport({ ratio: 1 });
    await expect(send).toBeInViewport({ ratio: 1 });
    await p.client.getByRole('button', { name: 'Máy bị lag', exact: true }).click();
    await expect(input).toHaveValue('Máy của em đang bị lag.');
    await p.client.getByRole('button', { name: 'Gọi món', exact: true }).click();
    await expect(input).not.toBeVisible();
    await p.client.getByRole('button', { name: 'Trò chuyện với quầy', exact: true }).click();
    await expect(input).toHaveValue('Máy của em đang bị lag.');
    await input.press('Shift+Enter');
    await input.pressSequentially('Nhờ quầy hỗ trợ.');
    const text = 'Máy của em đang bị lag.\nNhờ quầy hỗ trợ.';
    await expect(input).toHaveValue(text);
    await input.press('Enter');
    await expect(p.client.getByText(text, { exact: true })).toBeVisible();
    await expect(input).toHaveValue('');
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(`/chat?session=${p.state.sessionId}`);
    const counterInput = page.getByLabel('Nội dung tin nhắn');
    await expect(counterInput).toBeInViewport({ ratio: 1 });
    await counterInput.fill('Quầy đã nhận, nhân viên sẽ đến máy của bạn.');
    await counterInput.press('Enter');
    await expect(
      p.client.getByText('Quầy đã nhận, nhân viên sẽ đến máy của bạn.', { exact: true }),
    ).toBeVisible();
    await expect(p.client.locator('[data-message-side="incoming"]')).toHaveCount(1);
    await expect(p.client.locator('[data-message-side="outgoing"]')).toHaveCount(1);
    mkdirSync(resolve('../../tmp'), { recursive: true });
    await p.client.screenshot({ path: '../../tmp/client-chat-redesign.png', fullPage: true });
    await page.screenshot({ path: '../../tmp/counter-chat-redesign.png', fullPage: true });
    await p.client.setViewportSize({ width: 390, height: 844 });
    await expect(input).toBeInViewport({ ratio: 1 });
    await expect(send).toBeInViewport({ ratio: 1 });
    expect(await p.client.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    const clientCsrf = (await p.context.cookies()).find((cookie) => cookie.name === 'cg_csrf')!.value;
    const longMessage = 'Tin nhắn nhiều dòng để kiểm tra vùng cuộn.\n'.repeat(24) + 'a'.repeat(300);
    expect(
      (
        await p.client.request.post(`/api/v1/chat/sessions/${p.state.sessionId}/messages`, {
          headers: { 'X-CSRF-Token': clientCsrf },
          data: { clientMessageId: randomUUID(), content: longMessage },
        })
      ).status(),
    ).toBe(201);
    const history = p.client.getByRole('log', { name: 'Tin nhắn trong cuộc trò chuyện' });
    await expect.poll(() => history.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    await expect(input).toBeInViewport({ ratio: 1 });
    await expect(send).toBeInViewport({ ratio: 1 });
    expect(await p.client.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await p.client.screenshot({ path: '../../tmp/client-chat-redesign-mobile.png', fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(counterInput).toBeInViewport({ ratio: 1 });
    await page.getByRole('button', { name: 'Cuộc trò chuyện', exact: true }).click();
    await expect(counterInput).not.toBeVisible();
    await page.getByRole('button', { pressed: true }).click();
    await expect(counterInput).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: '../../tmp/counter-chat-redesign-mobile.png', fullPage: true });
    expect(errors).toEqual([]);
  } finally {
    await page.request.post(`/api/v1/gaming-sessions/${p.state.sessionId}/end`, {
      headers: { 'X-CSRF-Token': p.csrf, 'Idempotency-Key': randomUUID() },
      data: { paymentMethod: 'DEFERRED' },
    });
    await p.context.close();
  }
});

test('floor tiles show unread messages and food requests for the correct machine and clear after handling', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000);
  const p = await setup(page, browser);
  try {
    await page.goto('/floor');
    await p.client.getByLabel('Nội dung tin nhắn').fill('Nhờ quầy hỗ trợ máy của em');
    await p.client.getByRole('button', { name: 'Gửi tin nhắn' }).click();
    await expect(
      page.getByRole('link', { name: `${p.station.code}: 1 tin nhắn chưa đọc`, exact: true }),
    ).toBeVisible();
    await p.client.getByLabel('Nội dung tin nhắn').fill('Em muốn gọi thêm nước');
    await p.client.getByRole('button', { name: 'Gửi tin nhắn' }).click();
    const chatBadge = page.getByRole('link', { name: `${p.station.code}: 2 tin nhắn chưa đọc`, exact: true });
    await expect(chatBadge).toBeVisible();
    await expect(chatBadge).toHaveAttribute('href', `/chat?session=${p.state.sessionId}`);

    const name = `Nước thử ${Date.now()}`;
    const created = await page.request.post('/api/v1/menu', {
      headers: { 'X-CSRF-Token': p.csrf },
      data: { code: `FN${Date.now().toString(36)}`.toUpperCase(), name, category: 'DRINK', priceVnd: 10_000 },
    });
    expect(created.status()).toBe(201);
    await p.client.getByRole('button', { name: 'Gọi món', exact: true }).click();
    await p.client.getByRole('button', { name: `Thêm ${name}`, exact: true }).click();
    await p.client.getByRole('button', { name: 'Gửi đơn đến quầy' }).click();
    await expect(p.client.getByText(/Đã gửi đơn OD-/)).toBeVisible();
    const orderBadge = page.getByRole('link', {
      name: `${p.station.code}: 1 đơn gọi món chờ nhận`,
      exact: true,
    });
    await expect(orderBadge).toBeVisible({ timeout: 10_000 });
    await expect(chatBadge).toBeVisible();
    mkdirSync(resolve('../../tmp'), { recursive: true });
    await page.screenshot({ path: '../../tmp/floor-notifications.png', fullPage: true });

    await chatBadge.click();
    await expect(page).toHaveURL(new RegExp(`/chat\\?session=${p.state.sessionId}$`));
    await expect(page.getByText('Nhờ quầy hỗ trợ máy của em', { exact: true }).last()).toBeVisible();
    await expect(page.getByRole('link', { name: /tin nhắn chưa đọc/ })).toHaveCount(0);
    await page.goto('/floor');
    await expect(page.getByRole('button', { name: new RegExp(p.station.code) })).toBeVisible();
    await expect(
      page.getByRole('link', { name: `${p.station.code}: 2 tin nhắn chưa đọc`, exact: true }),
    ).toHaveCount(0);
    await orderBadge.click();
    await expect(page.getByLabel('Trạng thái đơn')).toHaveValue('PENDING');
    await expect(page.getByRole('button', { name: 'Bỏ lọc máy' })).toContainText(p.station.code);
    await expect(page.getByRole('article', { name: /^Đơn OD-/ })).toHaveCount(1);
    await page.getByRole('button', { name: 'Nhận đơn', exact: true }).click();
    await expect(page.getByText('Chưa có đơn phù hợp')).toBeVisible();
    await page.goto('/floor');
    await expect(page.getByRole('button', { name: new RegExp(p.station.code) })).toBeVisible();
    await expect(orderBadge).toHaveCount(0);
  } finally {
    await page.request.post(`/api/v1/gaming-sessions/${p.state.sessionId}/end`, {
      headers: { 'X-CSRF-Token': p.csrf, 'Idempotency-Key': randomUUID() },
      data: { paymentMethod: 'DEFERRED' },
    });
    await p.context.close();
  }
});

test('two browser windows exchange scoped SSE chat; unread, reload, station persistence and settlement', async ({
  page,
  browser,
}) => {
  await observeChat(page);
  const p = await setup(page, browser);
  try {
    await p.client.getByLabel('Nội dung tin nhắn').fill('Anh chị hỗ trợ máy giúp em');
    await p.client.getByRole('button', { name: 'Gửi tin nhắn' }).click();
    await expect(page.getByRole('link', { name: /tin nhắn chưa đọc/ })).toBeVisible();
    await page.getByRole('link', { name: /tin nhắn chưa đọc/ }).click();
    await expect(page.getByText('Anh chị hỗ trợ máy giúp em', { exact: true }).last()).toBeVisible();
    await expect(page.getByRole('link', { name: /tin nhắn chưa đọc/ })).toHaveCount(0);
    await expect
      .poll(
        async () =>
          page.evaluate((id) => window.testChatEvents.some((e) => e.sessionId === id), p.state.sessionId),
        { timeout: 5000 },
      )
      .toBe(true);
    await page.getByLabel('Nội dung tin nhắn').fill('Quầy đã nhận, bạn chờ một chút nhé');
    await page.getByRole('button', { name: 'Gửi tin nhắn' }).click();
    await expect(p.client.getByText('Quầy đã nhận, bạn chờ một chút nhé', { exact: true })).toBeVisible();
    await expect
      .poll(
        async () =>
          p.client.evaluate((id) => window.testChatEvents.some((e) => e.sessionId === id), p.state.sessionId),
        { timeout: 5000 },
      )
      .toBe(true);
    mkdirSync(resolve('../../tmp'), { recursive: true });
    await page.screenshot({ path: '../../tmp/chat-counter.png', fullPage: true });
    await p.client.screenshot({ path: '../../tmp/chat-client.png', fullPage: true });

    // Reload keeps the workstation binding and restores the same session without a second login.
    await p.client.reload();
    await expect(p.client.getByRole('heading', { name: `Chào Khách ${p.username}!` })).toBeVisible();
    await p.client.getByRole('button', { name: 'Trò chuyện với quầy', exact: true }).click();
    await expect(p.client.getByText('Quầy đã nhận, bạn chờ một chút nhé', { exact: true })).toBeVisible();
    await expect(p.client.getByLabel('Nội dung tin nhắn')).toBeEnabled();
    expect((await (await p.client.request.get('/api/v1/client/current')).json()).sessionId).toBe(
      p.state.sessionId,
    );

    await p.client.getByRole('button', { name: 'Đăng xuất & kết thúc phiên' }).click();
    await p.client.getByRole('button', { name: 'Kết thúc & thanh toán', exact: true }).click();
    await expect(p.client.getByRole('heading', { name: 'Đã kết thúc phiên chơi' })).toBeVisible();
    await expect(page.getByLabel('Nội dung tin nhắn')).toBeDisabled();
    await expect(page.getByText('Phiên đã kết thúc · Lịch sử trò chuyện')).toBeVisible();
    await expect(page.getByText('Anh chị hỗ trợ máy giúp em', { exact: true }).last()).toBeVisible();
    const ended = await (await page.request.get(`/api/v1/gaming-sessions/${p.state.sessionId}`)).json();
    expect(ended.status).toBe('ENDED');
    expect(ended.paymentStatus).toBe('CONFIRMED');
  } finally {
    await p.context.close();
  }
});

test('another customer receives no foreign chat metadata; account lock closes the client SSE stream', async ({
  page,
  browser,
}) => {
  const p = await setup(page, browser);
  const otherContext = await browser.newContext({ baseURL: 'http://localhost:5174' });
  const other = await otherContext.newPage();
  try {
    await observeChat(other);
    await other.goto('/login');
    await other.getByLabel('Tên đăng nhập').fill('customer01');
    await other.getByLabel('Mật khẩu', { exact: true }).fill(seed.SEED_CUSTOMER_PASSWORD);
    await other.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
    await expect(other.getByRole('heading', { name: 'Phòng máy 3D' })).toBeVisible();
    await p.client.getByLabel('Nội dung tin nhắn').fill('Tin riêng của máy này');
    await p.client.getByRole('button', { name: 'Gửi tin nhắn' }).click();
    await expect(p.client.getByText('Tin riêng của máy này', { exact: true })).toBeVisible();
    const foreign = await other.request.get(`/api/v1/chat/sessions/${p.state.sessionId}/messages`);
    expect(foreign.status()).toBe(404);
    expect(
      await other.evaluate((id) => window.testChatEvents.some((e) => e.sessionId === id), p.state.sessionId),
    ).toBe(false);
    const closedBeforeLock = await p.client.evaluate(() => window.testChatErrors + window.testChatCloses);
    const locked = await page.request.post(`/api/v1/customers/${p.created.id}/account/lock`, {
      headers: { 'X-CSRF-Token': p.csrf },
    });
    expect(locked.status()).toBe(200);
    await expect
      // A 401 from heartbeat/current can close the browser stream before a native SSE error fires.
      .poll(async () => p.client.evaluate(() => window.testChatErrors + window.testChatCloses), {
        timeout: 12_000,
      })
      .toBeGreaterThan(closedBeforeLock);
    const denied = await p.client.request.post('/api/v1/client/heartbeat', {
      headers: { 'X-CSRF-Token': (await p.context.cookies()).find((c) => c.name === 'cg_csrf')?.value ?? '' },
    });
    expect(denied.status()).toBe(401);
  } finally {
    await page.request.post(`/api/v1/gaming-sessions/${p.state.sessionId}/end`, {
      headers: { 'X-CSRF-Token': p.csrf, 'Idempotency-Key': randomUUID() },
      data: { paymentMethod: 'DEFERRED' },
    });
    await otherContext.close();
    await p.context.close();
  }
});
