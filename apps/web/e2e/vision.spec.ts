import { expect, test } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import seed from './seed.json' with { type: 'json' };

test('Admin configures camera + ROI; simulated publisher observations reach Floor with DEMO badge', async ({
  page,
}) => {
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill('admin');
  await page.getByLabel('Mật khẩu').fill(seed.SEED_ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
  await page.getByRole('link', { name: 'Camera', exact: true }).click();
  await page.getByRole('button', { name: 'Thêm camera' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Mã camera').fill('cam-a');
  await dialog.getByLabel('Tên camera').fill('Camera A demo');
  await dialog.getByRole('button', { name: 'Lưu camera' }).click();
  await expect(page.getByText('Camera A demo · cam-a')).toBeVisible();
  await page.getByRole('button', { name: 'Vùng ghế', exact: true }).click();
  const roi = page.getByRole('dialog');
  await roi.getByLabel('Ghế', { exact: true }).selectOption({ label: 'S-08' });
  for (const [x, y] of [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ]) {
    await roi.getByLabel('Tọa độ X').fill(String(x));
    await roi.getByLabel('Tọa độ Y').fill(String(y));
    await roi.getByRole('button', { name: 'Thêm điểm' }).click();
  }
  await roi.getByRole('button', { name: 'Lưu vùng ghế' }).click();
  await expect(roi.getByRole('status')).toHaveText('Đã lưu vùng ghế');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    roi.getByRole('button', { name: 'Xuất cấu hình Python' }).click(),
  ]);
  const configPath = await download.path();
  expect(configPath).toBeTruthy();
  await roi.getByRole('button', { name: 'Đóng' }).click();
  const root = resolve(process.cwd(), '../..');
  // Public Python publisher path, not a browser mock: UTC observations and bearer service auth.
  execFileSync(
    'python3',
    [
      '-c',
      [
        'from datetime import datetime, timezone',
        'from cyberguard_vision.publisher import Publisher, make_event',
        'from cyberguard_vision.tracker import StateChange',
        'from cyberguard_vision.config import load_config',
        'from cyberguard_vision.roi import assign_people_to_seats, Box',
        'import sys',
        'cfg = load_config(sys.argv[1])',
        'assert cfg.camera_id == "cam-a" and cfg.seats[0].seat_id == "S-08"',
        'mapped = assign_people_to_seats([Box(40,20,120,110,0.93)], cfg.seats, 160,120)',
        'assert mapped == {"S-08": 0.93}',
        'p = Publisher("http://localhost:3100", spool_path="tmp/e2e-vision-spool.jsonl", max_retries=0)',
        'event = make_event(cfg.camera_id, StateChange("S-08", "OCCUPIED", mapped["S-08"], 0), datetime.now(timezone.utc), "SIMULATED")',
        'report = p.publish([event])',
        'assert report.accepted == 1 and report.rejected == 0 and report.spooled == 0, report',
        'p.close()',
      ].join('\n'),
      configPath!,
    ],
    {
      cwd: root,
      env: {
        ...process.env,
        PYTHONPATH: resolve(root, 'services/image-processing'),
        CG_VISION_TOKEN: seed.SEED_VISION_TOKEN,
      },
      timeout: 15000,
      stdio: 'pipe',
    },
  );
  await page.getByRole('link', { name: 'Sơ đồ phòng máy' }).click();
  const pc08 = page.getByRole('button', { name: /PC-08/ });
  await expect(pc08.getByText('Ghế: Có người')).toBeVisible({ timeout: 5000 });
  await expect(pc08.getByText('DEMO')).toBeVisible();
});

test('Staff cannot configure cameras or inspect automation history', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Tên đăng nhập').fill('staff1');
  await page.getByLabel('Mật khẩu').fill(seed.SEED_STAFF_PASSWORD);
  await page.getByRole('button', { name: 'Đăng nhập' }).click();
  await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();
  for (const path of ['/cameras', '/automation']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Bạn không có quyền xem trang này' })).toBeVisible();
  }
});
