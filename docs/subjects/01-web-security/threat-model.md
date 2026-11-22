# Mô Hình Đe Dọa An Ninh (STRIDE Threat Model) — CyberGuard

Tài liệu này xác định các rủi ro bảo mật tiềm ẩn trên toàn bộ bề mặt tấn công của hệ thống CyberGuard theo phương pháp luận **STRIDE** (Spoofing, Tampering, Repudiation, Information Disclosure, Denial of Service, Elevation of Privilege), các biện pháp giảm thiểu (Mitigations) và bài kiểm thử tự động chứng minh (Proof Tests).

---

## 1. Bề Mặt Tấn Công & Phân Tích STRIDE

| # | Thành phần / Luồng nghiệp vụ | Mối đe dọa (Threat Description) | Phân loại STRIDE | Biện pháp giảm thiểu (Mitigation) | Test kiểm chứng (Proof Test) |
|---|---|---|:---:|---|---|
| **TM-01** | **Xác thực & Đăng nhập** (`/api/v1/auth/login`) | Kẻ tấn công thực hiện brute-force đoán mật khẩu quản trị viên hoặc nhân viên. | **Spoofing** (Mạo danh) | - Giới hạn tần suất: tối đa 5 lần thử sai trong 5 phút.<br>- Khóa tạm tài khoản trong 15 phút khi vượt ngưỡng (`lockedUntil`).<br>- Ghi nhận sự kiện `SECURITY_ALERT` loại `failed_login_burst`. | `apps/api/test/auth.e2e-spec.ts` › `SEC-05: 5 login fail liên tiếp → khóa tạm 15 phút + 429 + log` |
| **TM-02** | **Quản lý Phiên & Cookie** (`auth_sessions`, `cg_sid`) | Đánh cắp hoặc nghe lén cookie phiên, hoặc tấn công Cross-Site Request Forgery (CSRF). | **Tampering** (Can thiệp)<br>**Info Disclosure** | - Cookie `cg_sid` có cờ `HttpOnly`, `SameSite=Lax`, `Path=/`, tiền tố `__Host-` trên HTTPS.<br>- CSRF token kép (double-submit cookie `cg_csrf` kết hợp header `X-CSRF-Token`).<br>- Hết hạn cứng 8h và thu hồi phiên trên DB khi logout. | `apps/api/test/auth.e2e-spec.ts` › `SEC-10: session hết hạn → 401`<br>`apps/api/test/https.e2e-spec.ts` › `SEC-09`<br>`apps/web/e2e/demo-cross-subject.spec.ts` › `badPricingRes 403` |
| **TM-03** | **Ví tiền & Quyết toán** (`/api/v1/gaming-sessions/:id/end`, `/wallets/:id/top-ups`) | Tấn công gửi đồng thời nhiều request để trừ tiền hoặc nạp tiền 2 lần (Race condition / Double spend). | **Tampering** (Toàn vẹn số dư)<br>**Elevation of Privilege** | - Khóa bi quan `SELECT ... FOR UPDATE` trên hàng phiên chơi.<br>- Kiểm tra trạng thái nguyên tử (`status === 'ACTIVE'`).<br>- Header bắt buộc `Idempotency-Key` với bảng lưu vết `idempotency_keys`.<br>- Tiền tệ lưu dạng số nguyên integer VND (cấm dùng float). | `apps/api/test/session-end.e2e-spec.ts` › `TC-04 / SEC-07: 2 request end song song`<br>`apps/api/test/topup.e2e-spec.ts` › `TC-05 / SEC-08: Nạp trùng key`<br>`apps/web/e2e/demo-cross-subject.spec.ts` › `Bước 8b & 8c` |
| **TM-04** | **Phân quyền người dùng & IDOR** (`/api/v1/customers/:id/transactions`, `/pricing-rules`) | Nhân viên tự ý nâng giá giờ chơi, hoặc khách hàng đọc lịch sử giao dịch ví của khách khác. | **Elevation of Privilege**<br>**Info Disclosure** | - RBAC nghiêm ngặt: Kiểm tra decorator `@RequirePermissions()`.<br>- Bảng giá chỉ có vai trò `ADMIN` (`pricing.manage`) mới được tạo/sửa.<br>- Kiểm tra sở hữu Object-Level: Khách chỉ được xem ví của chính mình; cố tình truy cập ID người khác trả về `404 Not Found` (không lộ metadata). | `apps/api/test/pricing.e2e-spec.ts` › `SEC-01 / TC-06: Staff gọi sửa giá → 403`<br>`apps/api/test/idor.e2e-spec.ts` › `SEC-02 / TC-07: Khách xem ví người khác → 404` |
| **TM-05** | **Giao tiếp Dịch vụ Nội bộ** (`/api/v1/internal/*`) | Kẻ tấn công hoặc client bên ngoài gọi giả mạo quan sát camera hoặc kết quả bất thường. | **Spoofing**<br>**Elevation of Privilege** | - Bearer token dịch vụ chuyên dụng (`cgs_*`) cho Vision Worker và Analytics Service.<br>- Guard phân quyền token scope (`vision:write`, `analytics:write`).<br>- Kiểm tra schema JSON đầu vào bằng Ajv (`additionalProperties: false`). | `apps/api/test/rbac.e2e-spec.ts` › `SEC-06: Token nội bộ thiếu scope → 403`<br>`apps/api/test/seat-observations.e2e-spec.ts` › `401/403/422` |
| **TM-06** | **Kịch bản Tự động hóa & Script CLI** (`scripts/src/cli.js`) | Lộ token dịch vụ trong log, file lịch sử; chạy đè tiến trình (overlapping jobs) gây cạn kiệt tài nguyên. | **Info Disclosure**<br>**Denial of Service** | - Tự động che dấu (redaction) token, mật khẩu, authorization header trên console và log file.<br>- File lock cơ chế PID atomic (`.lock`) ngăn chặn chạy trùng lặp.<br>- Ghi file nguyên tử (atomic write qua file tạm `.tmp` rồi rename). | `scripts/test/redact.test.js`<br>`scripts/test/lock.test.js`<br>`scripts/test/atomic.test.js`<br>`scripts/test/scheduler.test.js` |
| **TM-07** | **Camera & Dữ liệu Quan sát** (`camera-seat-regions`, `source_ref`) | Giả mạo dữ liệu camera, chèn video ngoài nguồn, hoặc camera ngắt kết nối không được phát hiện. | **Tampering**<br>**Repudiation** (Chối bỏ) | - Bắt buộc gắn cờ nguồn `source: "SIMULATED"` đối với dữ liệu giả lập/demo.<br>- Khi mất tín hiệu frame, chuyển ngay trạng thái ghế sang `UNKNOWN` (cấm tự ý suy luận `EMPTY`).<br>- Audit log bất biến mọi thao tác cập nhật cấu hình ROI camera. | `apps/api/test/seat-monitor.e2e-spec.ts` › `TC-10: Camera disconnect → UNKNOWN`<br>`apps/api/test/cameras.e2e-spec.ts` › `Audit ROI changes` |
| **TM-08** | **Quy trình Xử lý Cảnh báo** (`/api/v1/security-alerts/:id`) | Nhân viên xóa dấu vết cảnh báo hoặc đóng cảnh báo mà không kiểm tra thực tế. | **Repudiation**<br>**Tampering** | - Máy trạng thái cảnh báo một chiều: `OPEN` → `INVESTIGATING` → `RESOLVED` / `FALSE_POSITIVE`.<br>- Bắt buộc nhập ghi chú điều tra tối thiểu 10 ký tự (`resolutionNote`).<br>- Bảng `audit_logs` có trigger database PostgreSQL cấm hoàn toàn `UPDATE` và `DELETE`. | `apps/api/test/alerts.e2e-spec.ts` › `TC-15: Alert lifecycle & validation`<br>`apps/api/test/db-constraints.e2e-spec.ts` › `Trigger append-only` |

---

## 2. Các Cơ Chế Bảo Vệ Trọng Yếu Cốt Lõi

### 2.1. Phòng Thủ Dữ Liệu Kế Toán & Audit Trail Bất Biến (Immutable Ledger)
Để chống lại việc quản trị viên hoặc kẻ tấn công chiếm quyền cơ sở dữ liệu xóa dấu vết gian lận, bảng `wallet_transactions` và `audit_logs` được gắn trigger PL/pgSQL cấp database:
```sql
CREATE OR REPLACE FUNCTION prevent_mutation() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'append-only: % on % is not allowed', TG_OP, TG_TABLE_NAME;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_wallet_transactions_immutable
  BEFORE UPDATE OR DELETE OR TRUNCATE ON wallet_transactions
  FOR EACH STATEMENT EXECUTE FUNCTION prevent_mutation();
```

### 2.2. Kiểm Soát Xung Đột Đồng Thời (Concurrency & Idempotency)
- Sử dụng `SELECT ... FOR UPDATE` khi giải quyết phiên chơi để khóa dòng bản ghi trong transaction của PostgreSQL.
- Khóa duy nhất (Unique Index) theo `station_id` trên các phiên có trạng thái `ACTIVE` hoặc `PAUSED` đảm bảo một máy không bao giờ có 2 phiên mở cùng lúc.
- Bảng `idempotency_keys` lưu lại kết quả trả về của các request nạp tiền hoặc đóng phiên. Nếu client gửi lại request trùng key do timeout mạng, server trả về kết quả đã cache kèm header `Idempotent-Replayed: true` mà không thực hiện nghiệp vụ lần thứ hai.
