# Báo Cáo Kiểm Thử An Ninh & Hiệu Năng (Security Test & Load Smoke Report) — CyberGuard

**Học phần:** Phát triển phần mềm Web an toàn  
**Ngày thực hiện:** 2026-11-23  
**Môi trường thử nghiệm:**
- **Hệ điều hành:** Linux x86_64 (Ubuntu 24.04 LTS kernel 6.8)
- **CPU:** 11th Gen Intel(R) Core(TM) i5-1135G7 @ 2.40GHz (8 cores)
- **RAM:** 16 GB
- **Cơ sở dữ liệu:** PostgreSQL 16 trong Docker (`localhost:55432`)
- **Node.js:** v22.23.2 | **NestJS:** 10.4.22 | **React:** 18.3.1 | **Prisma:** 6.19.3

---

## 1. Kết Quả Kiểm Thử Bộ Tiêu Chí An Ninh SEC-01 → SEC-10

Toàn bộ 10 kịch bản kiểm thử bảo mật (spec §11.2) đã được chạy kiểm tra thực tế trên hệ thống và **100% ĐẠT (PASS)**:

| Mã kiểm thử | Tên kịch bản & Mục tiêu kiểm tra | Kết quả mong đợi | Kết quả thực tế | Tệp tin kiểm thử chứng minh | Trạng thái |
|---|---|---|---|---|:---:|
| **SEC-01** | **Phân quyền vai trò (RBAC):** Nhân viên gọi API thay đổi bảng giá | 403 Forbidden (`ACCESS_DENIED`) | 403 Forbidden | `apps/api/test/pricing.e2e-spec.ts` | **PASS** |
| **SEC-02** | **Chống IDOR:** Khách hàng truy cập lịch sử giao dịch ví của khách khác | 404 Not Found (không làm lộ metadata tồn tại) | 404 Not Found | `apps/api/test/idor.e2e-spec.ts` | **PASS** |
| **SEC-03** | **Chống XSS:** Khách hàng nhập payload script `<script>alert(1)</script>` | Backend lưu nguyên văn, trả JSON; UI React tự động escape HTML | Lưu nguyên văn, UI escape an toàn | `apps/api/test/customers.e2e-spec.ts`<br>`apps/web/src/pages/customers/CustomersPage.test.tsx` | **PASS** |
| **SEC-04** | **Chống SQL Injection:** Nhập payload SQLi (`' OR 1=1 --`) vào ô tìm kiếm | Truy vấn dùng Parameterized Query, không thay đổi cấu trúc truy vấn | Trả về 0 kết quả khớp ký tự | `apps/api/test/customers.e2e-spec.ts` | **PASS** |
| **SEC-05** | **Chống Brute Force:** Đăng nhập sai mật khẩu liên tiếp 5 lần trong 5 phút | Khóa tài khoản tạm thời 15 phút, trả mã lỗi 429 Too Many Requests | 429 Too Many Requests, lockedUntil ghi nhận | `apps/api/test/auth.e2e-spec.ts` | **PASS** |
| **SEC-06** | **Xác thực API nội bộ:** Gọi `/api/v1/internal/*` không có token dịch vụ hoặc sai scope | 401 Unauthorized hoặc 403 Forbidden | 401 / 403 | `apps/api/test/rbac.e2e-spec.ts`<br>`apps/api/test/seat-observations.e2e-spec.ts` | **PASS** |
| **SEC-07** | **Chống trừ tiền kép song song:** Gửi 2 request kết thúc phiên đồng thời trong cùng 1 mili-giây | Chỉ một giao dịch trừ tiền ví được tạo, tổng tiền và số dư nhất quán | Trừ ví 1 lần duy nhất, cả hai trả về 200 nhất quán | `apps/api/test/session-end.e2e-spec.ts`<br>`apps/web/e2e/demo-cross-subject.spec.ts` | **PASS** |
| **SEC-08** | **Cơ chế Idempotency nạp ví:** Gửi 2 request nạp tiền cùng một `Idempotency-Key` | Chỉ cộng tiền ví 1 lần, request thứ hai trả về kết quả đã cache | Tiền chỉ cộng 1 lần, nhận header `Idempotent-Replayed` | `apps/api/test/topup.e2e-spec.ts`<br>`apps/web/e2e/demo-cross-subject.spec.ts` | **PASS** |
| **SEC-09** | **Cưỡng chế HTTPS & Bảo mật Cookie:** Truy cập qua kênh không mã hóa | Bật cờ `Secure`, `SameSite=Lax`, `__Host-` prefix khi production | Tuân thủ chính sách Cookie an toàn | `apps/api/test/https.e2e-spec.ts` | **PASS** |
| **SEC-10** | **Hết hạn & Thu hồi phiên:** Sử dụng cookie session đã hết hạn hoặc sau khi logout | 401 Unauthorized, không cho phép truy cập tiếp | 401 Unauthorized | `apps/api/test/auth.e2e-spec.ts` | **PASS** |

---

## 2. Kiểm Tra Lỗ Hổng Thư Viện Phụ Thuộc (Dependency Vulnerability Audit)

### 2.1. Kiểm tra NPM Audit (`npm audit --omit=dev`)
Chạy kiểm tra các gói phụ thuộc runtime thực tế của ứng dụng:

```bash
$ npm audit --omit=dev
```

**Báo cáo ghi nhận:**
- 18 cảnh báo phân loại (10 moderate, 8 high) xuất phát từ các gói transitive phụ thuộc của framework NestJS/Express v10 và Prisma (`body-parser`, `multer`, `qs`, `effect`, `file-type`).
- Các lỗ hổng này chủ yếu liên quan đến ReDoS khi xử lý multipart upload hoặc buffer parsing lớn không giới hạn.
- **Biện pháp cô lập & kiểm soát tại CyberGuard:**
  1. Toàn bộ API payload JSON đều bị giới hạn kích thước nghiêm ngặt (`limit: '1mb'`).
  2. Không mở endpoint upload file multipart cho người dùng cuối (chỉ dùng JSON REST).
  3. Mọi dữ liệu đầu vào đều đi qua `ValidationPipe` với `whitelist: true` và `forbidNonWhitelisted: true`.
  4. Sẽ cập nhật lên NestJS v11+ và Prisma v7+ trong lộ trình bảo trì tiếp theo.

### 2.2. Kiểm tra Thư viện Python (Virtual Environment)
Các thư viện phục vụ xử lý ảnh và phân tích dữ liệu:
- `opencv-python`: 5.0.0.93
- `scikit-learn`: 1.9.1
- `pandas`: 3.1.1
- `numpy`: 2.5.3
- Toàn bộ gói phụ thuộc được cô lập hoàn toàn trong tiến trình độc lập, không mở cổng mạng trực tiếp ra internet (chỉ giao tiếp với API qua loopback token).

---

## 3. Kiểm Thử Tải Khói & Đo Lường Độ Trễ (Load Smoke & Latency NFR-06)

### 3.1. Kiểm thử tải khói bằng Autocannon
Thực hiện benchmark tải đồng thời trên endpoint `/api/v1/floor-plan` với phiên đăng nhập nhân viên hợp lệ:

```bash
$ npx autocannon -c 20 -d 10 -H "Cookie: cg_sid=...; cg_csrf=..." http://localhost:3000/api/v1/floor-plan
```

**Kết quả ghi nhận từ Autocannon (`tmp/load-smoke-autocannon.json`):**
- **Tổng số request thực hiện:** 10,009 requests trong 11 giây
- **Tốc độ xử lý trung bình (Throughput):** **909.91 req/sec**
- **Tỷ lệ lỗi (Errors / Timeouts / Non-2xx):** **0 lỗi (0.00%)**
- **Độ trễ trung vị (p50):** **20 ms**
- **Độ trễ phân vị 90 (p90):** **28 ms**
- **Độ trễ phân vị 97.5 (p97.5):** **35 ms**
- **Độ trễ phân vị 99 (p99):** **48 ms**
- **Độ trễ tối đa (Max latency):** **137 ms**

### 3.2. Đo lường chuyên sâu hiệu năng truy vấn SQL (NFR-06)
Thực hiện trong `apps/api/test/floor.e2e-spec.ts` (`tmp/perf-floor-plan.json`):
- Số lượng câu truy vấn SQL: **≤ 3 queries** (loại bỏ hoàn toàn vấn đề N+1 query bằng Prisma `include`).
- Độ trễ p50 nội bộ: **4.85 ms**
- Độ trễ p95 nội bộ: **6.72 ms** (yêu cầu NFR-06 là < 300 ms trên máy dev).
- **Kết luận:** Hệ thống vượt xa tiêu chuẩn NFR-06 với biên an toàn lớn (> 40 lần so với giới hạn 300 ms).
