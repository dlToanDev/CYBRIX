# Báo Cáo Nghiệm Thu Toàn Diện Phase 6: Integration, Report & Defense

**Dự án:** CyberGuard — Hệ thống quản lý Cyber Game an toàn và bảo mật  
**Thời gian hoàn thành:** 2026-11-23  
**Trạng thái:** HOÀN THÀNH (DONE)  

---

## 1. Kết Quả Task 6.1: Demo Liên Môn Tự Động Hóa (Repeatability Verification)

Quy trình reset môi trường và chạy kiểm thử E2E liên môn 8 bước (spec §16) được thực thi tự động qua lệnh:
```bash
for i in 1 2 3; do
  node scripts/demo/reset-demo.js
  npm -w apps/web run test:e2e -- e2e/demo-cross-subject.spec.ts
done
```

**Kết quả ghi nhận:** 3/3 lần chạy liên tiếp đều **THÀNH CÔNG (100% PASS)**:
- **Lần chạy 1/3:** `1 passed (15.5s)`
- **Lần chạy 2/3:** `1 passed (15.3s)`
- **Lần chạy 3/3:** `1 passed (15.4s)`

Các bước được kiểm chứng trong Playwright (`apps/web/e2e/demo-cross-subject.spec.ts`):
1. Tạo khách hàng mới qua giao diện Web.
2. Nạp 100.000 VND vào ví bằng tiền mặt.
3. Mở phiên máy PC-08, chốt snapshot giá 10.000 VND/giờ.
4. Giả lập camera nhận diện S-08 (OCCUPIED) và S-09 (OCCUPIED không phiên).
5. Quét luật phát hiện bất thường `seat_session_mismatch` và kích hoạt cảnh báo OPEN.
6. Quản trị viên mở drawer điều tra (INVESTIGATING) và giải quyết (RESOLVED) với ghi chú hợp lệ.
7. Kết thúc phiên PC-08, thanh toán bằng ví và kiểm tra lịch sử sự kiện hệ thống.
8. Thử nghiệm an ninh: chặn quyền sửa giá 403, chống trừ tiền kép song song với cùng một số dư ví nhất quán.

Tài liệu hướng dẫn kịch bản demo: [demo-runbook.md](../../../00-overview/demo-runbook.md).

---

## 2. Kết Quả Task 6.2: Kiểm Thử An Ninh & Tải Khói (Security Review & Load Smoke)

### 2.1. Kiểm thử an ninh SEC-01 → SEC-10
Toàn bộ 10 kịch bản bảo mật chuyên sâu đều ĐẠT (PASS):
- `SEC-01`: Nhân viên sửa bảng giá bị từ chối 403.
- `SEC-02`: Chống IDOR xem ví khách hàng khác trả về 404.
- `SEC-03`: Lưu nguyên văn XSS, UI React escape an toàn.
- `SEC-04`: Chống SQL Injection trong tìm kiếm khách hàng.
- `SEC-05`: 5 lần login sai trong 5 phút khóa tài khoản tạm thời 15 phút + 429.
- `SEC-06`: Chặn token nội bộ thiếu quyền truy cập /internal/*.
- `SEC-07`: 2 request end session song song chỉ trừ tiền 1 lần.
- `SEC-08`: Nạp ví cùng Idempotency-Key không cộng tiền 2 lần.
- `SEC-09`: Cưỡng chế chính sách Cookie an toàn.
- `SEC-10`: Thu hồi phiên tức thì khi đăng xuất hoặc hết hạn.

Tài liệu chi tiết:
- [threat-model.md](../../../subjects/01-web-security/threat-model.md)
- [security-test-report.md](../../../subjects/01-web-security/security-test-report.md)

### 2.2. Kiểm thử tải khói bằng Autocannon (Load Smoke)
Thực hiện trên endpoint `/api/v1/floor-plan`:
```text
================ LOAD SMOKE RESULT ================
URL:          http://localhost:3000/api/v1/floor-plan
Connections:  20
Duration:     11.02 seconds
Total reqs:   10,009 requests
Throughput:   909.91 req/sec
Errors:       0 (0.00%)
Timeouts:     0
Latency p50:  20 ms
Latency p90:  28 ms
Latency p97.5:35 ms
Latency p99:  48 ms
Max Latency:  137 ms
====================================================
```
- Số câu truy vấn SQL: **≤ 3 queries** (không N+1).
- p95 nội bộ đạt **6.72 ms** (yêu cầu NFR-06 < 300 ms). ĐẠT xuất sắc.

---

## 3. Kết Quả Task 6.3: 4 Báo Cáo Học Phần & Giới Hạn Đã Biết

### 3.1. Báo cáo Markdown nguồn:
1. **Web an toàn:** [docs/subjects/01-web-security/report.md](../../../subjects/01-web-security/report.md)
2. **Xử lý ảnh:** [docs/subjects/02-image-processing/report.md](../../../subjects/02-image-processing/report.md)
3. **Phân tích dữ liệu:** [docs/subjects/03-data-analytics/report.md](../../../subjects/03-data-analytics/report.md)
4. **Ngôn ngữ kịch bản:** [docs/subjects/04-scripting-language/report.md](../../../subjects/04-scripting-language/report.md)

### 3.2. Báo cáo Word nộp chính thức (.docx):
1. `docs/word/01-web-security/CyberGuard_WebAnToan_BaoCao.docx` (43 KB)
2. `docs/word/02-image-processing/CyberGuard_XuLyAnh_BaoCao.docx` (42 KB)
3. `docs/word/03-data-analytics/CyberGuard_PhanTichDuLieu_BaoCao.docx` (39 KB)
4. `docs/word/04-scripting-language/CyberGuard_NgonNguKichBan_BaoCao.docx` (42 KB)

### 3.3. Giới hạn đã biết:
Công bố đầy đủ tại [known-limitations.md](../../../00-overview/known-limitations.md):
- Không cài đặt PC Client Agent.
- Thanh toán nội bộ demo.
- Dữ liệu sự kiện tổng hợp (synthetic log dataset).
- Ràng buộc góc quay camera và ánh sáng.

---

## 4. Tổng Kết Toàn Diện Hệ Thống (All Test Suites)

- **API E2E Tests:** 26/26 suites passed, 200/200 tests passed.
- **Web Unit Tests:** 17/17 files passed, 54/54 tests passed.
- **Scripts Tests:** 48/48 tests passed (bao gồm test 100,000 stream events dưới 64 MiB heap).
- **Vision PyTest:** 69 passed, 1 skipped.
- **Cross-Subject E2E:** 3/3 runs passed.
