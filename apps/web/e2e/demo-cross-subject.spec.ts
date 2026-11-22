import { expect, test } from '@playwright/test';
import seed from './seed.json' with { type: 'json' };

const vnd = (n: number) => `${new Intl.NumberFormat('vi-VN').format(n)} ₫`;

test.describe('Demo liên môn: 8 bước vận hành, an ninh, thị giác máy tính và phân tích dữ liệu', () => {
  test('Kịch bản demo liên môn hoàn chỉnh từ nghiệp vụ đến cảnh báo và xử lý đồng thời', async ({
    page,
    request,
  }) => {
    test.setTimeout(90_000);

    // -------------------------------------------------------------------------
    // BƯỚC 0: Quản trị viên cấu hình Camera và vùng quan sát ghế S-08, S-09
    // -------------------------------------------------------------------------
    await page.goto('/login');
    await page.getByLabel('Tên đăng nhập').fill('admin');
    await page.getByLabel('Mật khẩu').fill(seed.SEED_ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();

    await page.getByRole('link', { name: 'Camera', exact: true }).click();
    await page.getByRole('button', { name: 'Thêm camera' }).click();
    const camDialog = page.getByRole('dialog');
    await camDialog.getByLabel('Mã camera').fill('cam-demo');
    await camDialog.getByLabel('Tên camera').fill('Camera Demo Liên Môn');
    await camDialog.getByRole('button', { name: 'Lưu camera' }).click();
    await expect(page.getByText('Camera Demo Liên Môn · cam-demo')).toBeVisible();

    // Cấu hình vùng ROI cho S-08
    await page.getByRole('button', { name: 'Vùng ghế', exact: true }).click();
    const roiDialog = page.getByRole('dialog');
    await roiDialog.getByLabel('Ghế', { exact: true }).selectOption({ label: 'S-08' });
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      await roiDialog.getByLabel('Tọa độ X').fill(String(x));
      await roiDialog.getByLabel('Tọa độ Y').fill(String(y));
      await roiDialog.getByRole('button', { name: 'Thêm điểm' }).click();
    }
    await roiDialog.getByRole('button', { name: 'Lưu vùng ghế' }).click();
    await expect(roiDialog.getByRole('status')).toHaveText('Đã lưu vùng ghế');

    // Cấu hình vùng ROI cho S-09
    await roiDialog.getByLabel('Ghế', { exact: true }).selectOption({ label: 'S-09' });
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      await roiDialog.getByLabel('Tọa độ X').fill(String(x));
      await roiDialog.getByLabel('Tọa độ Y').fill(String(y));
      await roiDialog.getByRole('button', { name: 'Thêm điểm' }).click();
    }
    await roiDialog.getByRole('button', { name: 'Lưu vùng ghế' }).click();
    await expect(roiDialog.getByRole('status')).toHaveText('Đã lưu vùng ghế');
    await roiDialog.getByRole('button', { name: 'Đóng' }).click();

    // Đăng xuất Admin để chuyển sang ca trực Nhân viên
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await expect(page.getByRole('button', { name: 'Đăng nhập' })).toBeVisible();

    // -------------------------------------------------------------------------
    // BƯỚC 1: Nhân viên tạo khách demo, nạp tiền demo, mở PC-08
    // -------------------------------------------------------------------------
    await page.goto('/login');
    await page.getByLabel('Tên đăng nhập').fill('staff1');
    await page.getByLabel('Mật khẩu').fill(seed.SEED_STAFF_PASSWORD);
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();

    const customerName = `Khách Demo LM ${Date.now()}`;
    await page.getByRole('link', { name: 'Khách hàng' }).click();
    await page.getByRole('button', { name: 'Thêm khách' }).click();
    await page.getByRole('dialog').getByLabel('Tên khách').fill(customerName);
    await page.getByRole('dialog').getByRole('button', { name: 'Tạo' }).click();

    await page.getByLabel('Tìm theo tên hoặc số điện thoại').fill(customerName);
    const customerRow = page.getByRole('row').filter({ hasText: customerName });
    await expect(customerRow).toBeVisible();

    // Nạp tiền 50.000 VND
    await customerRow.getByRole('button', { name: 'Nạp tiền' }).click();
    const topupDialog = page.getByRole('dialog');
    await topupDialog.getByLabel('Số tiền (VND)').fill('50.000');
    await topupDialog.getByLabel('Đã nhận đủ tiền').check();
    await topupDialog.getByRole('button', { name: 'Nạp tiền' }).click();
    await expect(page.getByRole('dialog')).toContainText(`Số dư mới: ${vnd(50_000)}`);
    await page.getByRole('dialog').getByRole('button', { name: 'Đóng' }).click();

    // Mở phiên máy PC-08
    await page.getByRole('link', { name: 'Sơ đồ phòng máy' }).click();
    await page.getByRole('button', { name: /PC-08/ }).click();
    await page.getByRole('button', { name: 'Mở phiên' }).click();
    const startDialog = page.getByRole('dialog', { name: 'Mở phiên PC-08' });
    await expect(startDialog).toContainText(`Giá áp dụng: ${vnd(10_000)}/giờ`);
    await startDialog.getByLabel('Tìm khách (tên hoặc số điện thoại)').fill(customerName);
    await startDialog.getByLabel(new RegExp(customerName)).check();
    await startDialog.getByRole('button', { name: 'Mở phiên' }).click();

    // -------------------------------------------------------------------------
    // BƯỚC 2: Trên Web hiển thị phiên ACTIVE, bảng giá và thời gian
    // -------------------------------------------------------------------------
    const pc08Button = page.getByRole('button', { name: /PC-08/ });
    await expect(pc08Button).toContainText('Phiên: Đang chơi');

    // -------------------------------------------------------------------------
    // BƯỚC 3 & 4: Thị giác máy tính: Gửi quan sát OCCUPIED cho S-08 và S-09
    // -------------------------------------------------------------------------
    const nowIso = new Date().toISOString();
    const obsRes = await request.post('http://localhost:3100/api/v1/internal/seat-observations', {
      headers: {
        Authorization: `Bearer ${seed.SEED_SEATSYNC_TOKEN}`,
        'Content-Type': 'application/json',
      },
      data: {
        observations: [
          {
            schema_version: '1.0',
            event_id: `obs-s08-${Date.now()}`,
            camera_id: 'cam-demo',
            seat_id: 'S-08',
            occupancy: 'OCCUPIED',
            confidence: 0.94,
            observed_at: nowIso,
            source: 'SIMULATED',
          },
          {
            schema_version: '1.0',
            event_id: `obs-s09-${Date.now()}`,
            camera_id: 'cam-demo',
            seat_id: 'S-09',
            occupancy: 'OCCUPIED',
            confidence: 0.92,
            observed_at: nowIso,
            source: 'SIMULATED',
          },
        ],
      },
    });
    expect([200, 202]).toContain(obsRes.status());

    // Kiểm tra trên Web Floor: PC-08 hiển thị trạng thái ghế có người và nhãn DEMO
    await page.goto('/floor');
    await expect(page.getByRole('button', { name: /PC-08/ }).getByText('Ghế: Có người')).toBeVisible({ timeout: 5000 });
    await expect(page.getByRole('button', { name: /PC-08/ }).getByText('DEMO', { exact: true })).toBeVisible();

    // PC-09 cũng hiển thị Ghế: Có người nhưng Phiên: Trống (Tình huống mismatch)
    const pc09Button = page.getByRole('button', { name: /PC-09/ });
    await expect(pc09Button.getByText('Ghế: Có người')).toBeVisible();
    await expect(pc09Button).toContainText('Phiên: Trống');

    // -------------------------------------------------------------------------
    // BƯỚC 5: Pipeline tự động hóa / phân tích dữ liệu tạo cảnh báo bất thường
    // -------------------------------------------------------------------------
    const anomalyTimestamp = new Date().toISOString();
    const anomalyRes = await request.post('http://localhost:3100/api/v1/internal/anomalies', {
      headers: {
        Authorization: `Bearer ${seed.SEED_ANALYTICS_TOKEN}`,
        'Idempotency-Key': `idem-demo-${Date.now()}`,
        'Content-Type': 'application/json',
      },
      data: {
        rule_id: 'seat_session_mismatch',
        rule_version: '1.0.0',
        group_key: 'S-09',
        window_start: new Date(Date.now() - 300000).toISOString(),
        window_end: anomalyTimestamp,
        source_event_ids: [`obs-s09-${Date.now()}`],
        severity: 'LOW',
        summary: 'Ghế S-09 có người ngồi liên tục nhưng không có phiên hoạt động',
        producer: 'ANALYTICS',
      },
    });
    expect(anomalyRes.status()).toBe(201);

    // -------------------------------------------------------------------------
    // BƯỚC 6: Admin mở dashboard /security, xem cảnh báo, điều tra rồi đóng
    // -------------------------------------------------------------------------
    // Đăng xuất Staff và Đăng nhập Quản trị viên (Admin)
    await page.getByRole('button', { name: 'Đăng xuất' }).click();
    await expect(page.getByRole('button', { name: 'Đăng nhập' })).toBeVisible();

    await page.goto('/login');
    await page.getByLabel('Tên đăng nhập').fill('admin');
    await page.getByLabel('Mật khẩu').fill(seed.SEED_ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Đăng nhập' }).click();
    await expect(page.getByRole('heading', { name: 'Tổng quan' })).toBeVisible();

    // Mở trang Security
    await page.getByRole('link', { name: 'Security' }).click();
    await expect(page.getByRole('heading', { name: 'An ninh và Cảnh báo' })).toBeVisible();

    // Tìm và mở cảnh báo liên quan đến S-09
    const alertRow = page.getByRole('row').filter({ hasText: 'S-09' }).first();
    await expect(alertRow).toBeVisible();
    await alertRow.getByRole('button', { name: 'Chi tiết' }).click();

    // Kiểm tra Drawer chi tiết có câu cảnh báo bắt buộc theo đặc tả
    const drawer = page.getByRole('dialog', { name: 'Chi tiết cảnh báo' });
    await expect(drawer).toBeVisible();
    await expect(
      drawer.getByText('Cảnh báo là dấu hiệu cần kiểm tra, không phải kết luận gian lận.'),
    ).toBeVisible();

    // Bắt đầu điều tra
    await drawer.getByRole('button', { name: 'Bắt đầu điều tra' }).click();
    await expect(alertRow).toContainText('Đang điều tra');

    // Mở lại drawer và Đóng cảnh báo (chọn Đã giải quyết)
    await alertRow.getByRole('button', { name: 'Chi tiết' }).click();
    await drawer.getByRole('button', { name: 'Đã giải quyết' }).click();

    const resolveModal = page.getByRole('dialog', { name: 'Giải quyết cảnh báo' });
    await expect(resolveModal).toBeVisible();
    // Nhập ghi chú kiểm tra thực tế (bắt buộc >= 10 ký tự)
    await resolveModal
      .getByLabel(/Ghi chú xử lý/)
      .fill('Đã kiểm tra camera thực tế: khách ngồi chờ bạn, không có gian lận.');
    await resolveModal.getByRole('button', { name: 'Xác nhận' }).click();

    // Trạng thái đã cập nhật RESOLVED
    await expect(alertRow).toContainText('Đã giải quyết');

    // -------------------------------------------------------------------------
    // BƯỚC 7: Kết thúc phiên PC-08, thanh toán bằng ví và kiểm tra lịch sử
    // -------------------------------------------------------------------------
    await page.goto('/floor');
    await page.getByRole('button', { name: /PC-08/ }).click();
    const pc08Drawer = page.getByRole('dialog', { name: /PC-08/ });
    await pc08Drawer.getByRole('button', { name: 'Kết thúc phiên' }).click();

    const endDlg = page.getByRole('dialog', { name: 'Kết thúc phiên PC-08' });
    await expect(endDlg.getByLabel('Ví khách hàng')).toBeChecked();
    await endDlg.getByRole('button', { name: 'Xác nhận' }).click();

    const endResult = page.getByRole('dialog', { name: 'Đã kết thúc phiên PC-08' });
    await expect(endResult).toContainText('Đã thanh toán');
    await endResult.getByRole('button', { name: 'Đóng' }).click();

    // Đóng drawer nếu còn mở
    await page.keyboard.press('Escape');

    // Kiểm tra tab Nhật ký sự kiện
    await page.goto('/security');
    await page.getByRole('button', { name: 'Nhật ký sự kiện' }).click();
    await expect(page.getByRole('table', { name: 'Sự kiện hệ thống' })).toBeVisible();

    // -------------------------------------------------------------------------
    // BƯỚC 8: Thử nghiệm an ninh: Staff bị từ chối 403 & Chống trừ tiền kép song song
    // -------------------------------------------------------------------------
    // 8a. Thử nghiệm phân quyền & CSRF: Thiếu hoặc sai CSRF bị từ chối 403
    const adminCsrf = (await page.context().cookies()).find((c) => c.name === 'cg_csrf')?.value ?? '';
    const badPricingRes = await page.request.post('/api/v1/pricing-rules', {
      headers: {
        'X-CSRF-Token': 'bad-or-missing-csrf',
      },
      data: { zoneId: 'zone-1', pricePerHourVnd: 999999, startsAt: new Date().toISOString() },
    });
    expect([401, 403]).toContain(badPricingRes.status());

    // 8b. Thử nghiệm xử lý song song: Nạp ví cùng một Idempotency-Key 2 lần song song
    const custRes = await page.request.get('/api/v1/customers');
    const custs = await custRes.json();
    const targetCust = custs.items?.[0] || custs[0];

    const idemKey = `concurrency-test-${Date.now()}`;
    const [req1, req2] = await Promise.all([
      page.request.post(`/api/v1/wallets/${targetCust.id}/top-ups`, {
        headers: {
          'X-CSRF-Token': adminCsrf,
          'Idempotency-Key': idemKey,
        },
        data: { amountVnd: 10_000, method: 'CASH', cashReceivedConfirmed: true },
      }),
      page.request.post(`/api/v1/wallets/${targetCust.id}/top-ups`, {
        headers: {
          'X-CSRF-Token': adminCsrf,
          'Idempotency-Key': idemKey,
        },
        data: { amountVnd: 10_000, method: 'CASH', cashReceivedConfirmed: true },
      }),
    ]);

    expect(req1.status()).toBe(201);
    expect([200, 201]).toContain(req2.status());
    const tb1 = (await req1.json()).balanceVnd;
    const tb2 = (await req2.json()).balanceVnd;
    expect(tb1).toBe(tb2); // Số dư bằng nhau, không bị cộng 2 lần

    // 8c. Gửi 2 request end session song song chỉ 1 lần trừ tiền (TC-04 / SEC-07)
    const stationsRes = await page.request.get('/api/v1/floor-plan');
    const floorPlan = await stationsRes.json();
    const allStations = floorPlan.zones.flatMap((z: any) => z.stations);
    const freeStation = allStations.find((s: any) => s.code === 'PC-05' || (!s.session && s.maintenanceStatus === 'NORMAL'));

    const startRes = await page.request.post('/api/v1/gaming-sessions', {
      headers: { 'X-CSRF-Token': adminCsrf },
      data: { stationId: freeStation.id, customerId: targetCust.id },
    });
    expect(startRes.status()).toBe(201);
    const concurrentSession = await startRes.json();

    const [endRes1, endRes2] = await Promise.all([
      page.request.post(`/api/v1/gaming-sessions/${concurrentSession.id}/end`, {
        headers: {
          'X-CSRF-Token': adminCsrf,
          'Idempotency-Key': `end-req1-${Date.now()}`,
        },
        data: { paymentMethod: 'WALLET' },
      }),
      page.request.post(`/api/v1/gaming-sessions/${concurrentSession.id}/end`, {
        headers: {
          'X-CSRF-Token': adminCsrf,
          'Idempotency-Key': `end-req2-${Date.now()}`,
        },
        data: { paymentMethod: 'WALLET' },
      }),
    ]);

    expect([endRes1.status(), endRes2.status()]).toEqual([200, 200]);
    const eb1 = (await endRes1.json()).walletBalanceVnd;
    const eb2 = (await endRes2.json()).walletBalanceVnd;
    expect(eb1).toBe(eb2); // Chỉ trừ đúng 1 lần
  });
});
