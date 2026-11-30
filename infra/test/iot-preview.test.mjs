import test from 'node:test';
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { startDemo } from '../../scripts/iot/server.js';

test('IoT preview: presence, noise, failure, source selection and responsive layout', async (t) => {
  let now = Date.now();
  const demo = await startDemo({ port: 0, now: () => now, autoTick: false });
  t.after(() => demo.stop());
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(demo.url);
  await expect(page.getByRole('heading', { name: 'Ghế thông minh, không cần phần cứng.' })).toBeVisible();
  const canvas = page.locator('#room-canvas');
  await expect(canvas).toBeVisible();
  const initialScene = await canvas.screenshot();
  const first = page.locator('#card-S-08');
  await first.getByRole('button', { name: 'Có người', exact: true }).click();
  for (let i = 0; i < 2; i++) {
    now += 1000;
    await demo.tick();
  }
  await expect(page.locator('#status-S-08')).toHaveText('Có người');
  await expect(page.locator('#room-seat-S-08 .room-seat-status')).toHaveText('Có người');
  assert.notDeepEqual(await canvas.screenshot(), initialScene);
  const perspective = await canvas.screenshot();
  await page.getByRole('button', { name: 'Từ trên', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Từ trên', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  assert.notDeepEqual(await canvas.screenshot(), perspective);
  await page.getByRole('button', { name: 'Mặt trước', exact: true }).click();
  await page.getByRole('button', { name: 'Đặt lại', exact: true }).click();
  const reset = await canvas.screenshot();
  assert.deepEqual(reset, perspective);
  await canvas.focus();
  await page.keyboard.press('ArrowRight');
  assert.notDeepEqual(await canvas.screenshot(), reset);
  await page.keyboard.press('+');
  await page.keyboard.press('Home');
  const bounds = await canvas.boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.mouse.move(bounds.x + bounds.width / 2 + 70, bounds.y + bounds.height / 2 + 30, { steps: 5 });
  await page.mouse.up();
  assert.notDeepEqual(await canvas.screenshot(), reset);
  await page.getByRole('button', { name: 'Đặt lại', exact: true }).click();
  await page.locator('#room-seat-S-09').click();
  await expect(page.locator('#room-edit')).toHaveAttribute('href', '#card-S-09');
  await expect(page.locator('#room-seat-S-09')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#room-beams').uncheck();
  await page.locator('#room-beams').check();
  await expect(page.locator('#accepted')).toHaveText('0');
  await expect(page.locator('#api-badge')).toHaveText('OFFLINE');
  await first.getByRole('button', { name: 'Nhiễu', exact: true }).click();
  for (let i = 0; i < 6; i++) {
    now += 1000;
    await demo.tick();
  }
  await expect(page.locator('#status-S-08')).toHaveText('Có người');
  await first.getByRole('button', { name: 'Mất cảm biến', exact: true }).click();
  await expect(page.locator('#status-S-08')).toHaveText('Chưa rõ');
  await expect(page.locator('#room-seat-S-08 .room-seat-status')).toHaveText('Chưa rõ');
  await expect(page.locator('#room-seat-S-08 .room-seat-distance')).toHaveText('Mất tín hiệu');
  await first.getByRole('button', { name: 'Có người', exact: true }).click();
  for (let i = 0; i < 2; i++) {
    now += 1000;
    await demo.tick();
  }
  await expect(page.locator('#status-S-08')).toHaveText('Có người');
  await page.screenshot({ path: 'tmp/iot-demo-preview.png', fullPage: true });
  await canvas.screenshot({ path: 'tmp/iot-3d-room.png' });
  await page.getByRole('button', { name: 'Ngắt ESP32', exact: true }).click();
  now += 6000;
  await demo.tick();
  await expect(page.locator('#status-S-08')).toHaveText('Chưa rõ');
  await expect(page.locator('#room-link')).toHaveText('ESP32 đã ngắt');
  await expect(page.getByRole('button', { name: 'Kết nối lại', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Kết nối lại', exact: true }).click();
  await page.locator('#source').selectOption('wokwi');
  await expect(first.getByRole('button', { name: 'Có người', exact: true })).toBeDisabled();
  const { key } = await (await fetch(`${demo.url}/api/bootstrap`)).json();
  for (let i = 0; i < 3; i++) {
    now += 1000;
    const response = await fetch(`${demo.url}/api/reading`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-IoT-Demo-Key': key },
      body: JSON.stringify({
        device_id: 'esp32-iot-demo',
        reading_id: `3d-${i}`,
        seat_id: 'S-09',
        distance_cm: 35,
      }),
    });
    assert.equal(response.status, 202);
  }
  await expect(page.locator('#room-seat-S-09 .room-seat-status')).toHaveText('Có người');
  await expect(page.locator('#room-seat-S-09 .room-seat-distance')).toHaveText('35 cm');
  await expect(page.locator('#room-link')).toHaveText('ESP32 / Wokwi');
  now += 6000;
  await demo.tick();
  await expect(page.locator('#room-seat-S-09 .room-seat-status')).toHaveText('Chưa rõ');
  await page.route('**/api/state', (route) => route.abort());
  await expect(page.locator('#room-link')).toHaveText('Mất kết nối adapter');
  await page.unroute('**/api/state');
  await expect(page.locator('#room-link')).toHaveText('ESP32 / Wokwi');
  await expect(page.locator('#error')).toBeHidden();
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await page.evaluate(() => globalThis.document.documentElement.scrollWidth > globalThis.innerWidth),
    false,
  );
  await page.screenshot({ path: 'tmp/iot-demo-mobile.png', fullPage: true });
  assert.deepEqual(errors, []);
});
