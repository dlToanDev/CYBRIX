# Báo Cáo Học Phần 1: Phát Triển Phần Mềm Web An Toàn

**Học phần:** Phát triển phần mềm Web an toàn  
**Đề tài:** Phát triển hệ thống quản lý Cyber Game an toàn và bảo mật trên nền tảng Web (CyberGuard)  
**Tác giả:** Nhóm đồ án CyberGuard  
**Ngày hoàn thiện:** 2026-11-23  

---

## Mở Đầu

### 1. Lý do chọn đề tài
Mô hình kinh doanh phòng máy Cyber Game hiện đại tại Việt Nam vận hành hàng chục đến hàng trăm máy tính với doanh thu và giao dịch nạp ví diễn ra liên tục 24/7. Tuy nhiên, các phần mềm quản lý phòng máy truyền thống thường bộc lộ nhiều điểm yếu bảo mật nghiêm trọng:
- Dễ bị can thiệp bộ nhớ hoặc giả mạo gói tin thanh toán (Double spend / Race condition).
- Phân quyền lỏng lẻo giữa nhân viên ca trực và quản trị viên, tiềm ẩn nguy cơ sửa đổi doanh thu hoặc gian lận tiền giờ chơi.
- Thiếu cơ chế ghi nhật ký bất biến (Immutable Audit Trail) khiến việc điều tra sau sự cố gần như bất khả thi.

Dự án **CyberGuard** được phát triển nhằm giải quyết triệt để các thách thức trên bằng cách áp dụng các nguyên lý lập trình an toàn hiện đại (Secure Software Development Life Cycle), tuân thủ tiêu chuẩn OWASP ASVS và OWASP Top 10.

### 2. Mục tiêu đề tài
- Xây dựng hệ thống quản lý phòng máy Cyber Game toàn diện trên nền tảng Web hiện đại (NestJS, React, PostgreSQL).
- Triển khai kiến trúc xác thực đa tầng, phân quyền theo vai trò (RBAC) kết hợp ủy quyền cấp đối tượng (Object-level Authorization).
- Đảm bảo tính toàn vẹn tuyệt đối của dữ liệu kế toán và ví tiền thông qua kỹ thuật Idempotency, khóa bi quan cơ sở dữ liệu (`SELECT ... FOR UPDATE`), và Trigger chống sửa/xóa cấp PostgreSQL.
- Cung cấp giao diện trực quan theo thời gian thực (Floor plan, Sessions, Audit trail, Alerts).

### 3. Phạm vi đề tài (Scope & Limitations)
- **Trong phạm vi:** Quản lý sơ đồ máy, mở/kết thúc phiên chơi, ví tiền khách hàng, bảng giá theo khu vực, quản lý người dùng, giao tiếp an toàn với các dịch vụ nội bộ (Vision, Analytics), và kiểm thử bảo mật tự động.
- **Ngoài phạm vi:** Không cài đặt PC Client Agent ngầm tại máy khách; không tích hợp cổng thanh toán trực tiếp của ngân hàng (chỉ hỗ trợ tiền mặt và chuyển khoản demo); chi tiết tại [known-limitations.md](../../00-overview/known-limitations.md).

---

## Chương 1 — Khảo Sát & Phân Tích Yêu Cầu

### 1.1. Khảo sát nghiệp vụ Cyber Game
Hệ thống phòng máy bao gồm các khu vực chơi khác nhau (ví dụ: Standard, VIP) với bảng giá giờ chơi riêng biệt. Quy trình nghiệp vụ cốt lõi:
1. Đăng ký & nạp ví khách hàng: Khách hàng được định danh bằng số điện thoại, có ví số dư trả trước.
2. Mở phiên chơi: Nhân viên mở máy cho khách hàng hoặc khách vãng lai; hệ thống chốt snapshot đơn giá tại thời điểm mở.
3. Vận hành & giám sát: Cập nhật thời gian thực trạng thái máy (Trống, Đang sử dụng, Bảo trì) và trạng thái quan sát từ camera.
4. Kết thúc phiên & Quyết toán: Tính tiền dựa trên thời gian thực tế và đơn giá snapshot, ưu tiên khấu trừ từ ví điện tử.

### 1.2. Các tác nhân hệ thống (Actors)
- **Admin (Quản trị viên):** Toàn quyền cấu hình bảng giá, phân quyền tài khoản nhân viên, xem báo cáo doanh thu và xử lý cảnh báo an ninh cấp cao.
- **Staff (Nhân viên ca trực):** Thực hiện nạp tiền ví, mở/kết thúc phiên chơi, chuyển trạng thái bảo trì máy, và điều tra các cảnh báo bất thường.
- **Customer (Khách hàng):** Xem thông tin cá nhân, số dư ví và lịch sử phiên chơi của chính mình.
- **Internal Services (Dịch vụ nội bộ):** Vision Worker và Analytics Service giao tiếp qua token Bearer chuyên biệt.

### 1.3. Yêu cầu chức năng (Functional Requirements)
- **Nhóm A (Identity & Users):** UC-A01→A07 (Đăng nhập, đăng xuất, đổi mật khẩu, quản lý tài khoản, gán vai trò, khóa tài khoản).
- **Nhóm B (Operations & Billing):** UC-B01→B10 (Sơ đồ phòng máy, nạp tiền ví, mở phiên, kết thúc phiên, quyết toán tiền mặt/ví, cấu hình bảng giá).
- **Nhóm C (Floor, Real-time & Security):** UC-C01→C05 (Sơ đồ trực quan, nhật ký sự kiện, quản lý cảnh báo).

### 1.4. Yêu cầu phi chức năng (Non-Functional Requirements)
- **NFR-01 (Security First):** 100% endpoint được kiểm soát quyền, từ chối không có token hoặc sai role.
- **NFR-02 (Financial Precision):** Tiền tệ lưu trữ dạng số nguyên VND, cấm số thực float, không có chênh lệch kế toán.
- **NFR-06 (Performance):** Truy vấn sơ đồ phòng máy (`floor-plan`) tối đa 3 câu truy vấn SQL, độ trễ p95 < 300 ms.
- **NFR-07 (UI Resilience):** Xử lý đầy đủ 4 trạng thái giao diện: loading, empty, error, và success.

### 1.5. Ma Trận Phân Quyền (RBAC Matrix)

| Quyền hạn (Permission Code) | Diễn giải | Admin | Staff | Customer |
|---|---|:---:|:---:|:---:|
| `users.manage` | Quản lý tài khoản & phân quyền | ✅ | ❌ | ❌ |
| `pricing.manage` | Sửa bảng giá phòng máy | ✅ | ❌ | ❌ |
| `security.manage` | Quản lý & đóng cảnh báo an ninh | ✅ | ❌ | ❌ |
| `sessions.operate` | Mở & kết thúc phiên chơi | ✅ | ✅ | ❌ |
| `wallet.topup` | Nạp tiền vào ví khách hàng | ✅ | ✅ | ❌ |
| `stations.maintenance` | Chuyển máy sang bảo trì | ✅ | ✅ | ❌ |
| `floor.read` | Xem sơ đồ máy phòng net | ✅ | ✅ | ❌ |
| `wallet.read_own` | Xem số dư ví của chính mình | ✅ | ✅ | ✅ (Chỉ bản thân) |

---

## Chương 2 — Thiết Kế Hệ Thống

### 2.1. Kiến Trúc Tổng Thể
Hệ thống tuân theo kiến trúc 3 tầng chuẩn doanh nghiệp:
- **Tầng trình bày (Presentation Layer):** React 18, TypeScript, TailwindCSS, Vite, TanStack Query.
- **Tầng nghiệp vụ & API (Application Layer):** NestJS v10 với kiến trúc module hóa, class-validator, Helmet, Throttler Guard, ClsModule (truy vết Request ID).
- **Tầng dữ liệu (Data Layer):** PostgreSQL 16 quản lý bằng Prisma ORM, áp dụng các ràng buộc CHECK và PL/pgSQL Triggers.

### 2.2. Thiết Kế Cơ Sở Dữ Liệu (ERD & Ràng Buộc Khắt Khe)
Cơ sở dữ liệu được thiết kế tối ưu với các ràng buộc cấp thấp:
- **Ngăn chặn 2 phiên mở cùng máy:** Unique Partial Index:
  ```sql
  CREATE UNIQUE INDEX idx_one_open_session_per_station
  ON gaming_sessions (station_id)
  WHERE status IN ('ACTIVE', 'PAUSED');
  ```
- **Kế toán bất biến (Immutable Ledger):** Bảng `wallet_transactions` và `audit_logs` có trigger PL/pgSQL cấm hoàn toàn `UPDATE`, `DELETE`, và `TRUNCATE`.
- **Ràng buộc tiền tệ:** CHECK constraint đảm bảo số dư ví và giá trị giao dịch không bao giờ âm hoặc là số thực.

### 2.3. Sơ Đồ Trạng Thái Phiên Chơi & Quyết Toán (State Machine)
- Phiên chơi: `ACTIVE` → (`PAUSED` ⇄ `ACTIVE`) → `ENDED` / `CANCELLED`.
- Thanh toán: `PENDING` → `CONFIRMED`.

### 2.4. Sequence Diagram Quy Trình Mở & Kết Thúc Phiên
1. **Mở phiên:** Client gửi `POST /api/v1/gaming-sessions` kèm `stationId`, `customerId` → Kiểm tra quyền `sessions.operate` → Khóa dòng máy bằng `SELECT ... FOR UPDATE` → Kiểm tra trạng thái máy không bảo trì và không có phiên mở → Tạo bản ghi phiên với `priceSnapshotVnd` → Ghi nhận `system_events` và `audit_logs` → Trả về 201 Created.
2. **Kết thúc phiên:** Client gửi `POST /api/v1/gaming-sessions/:id/end` kèm `paymentMethod` và header `Idempotency-Key` → Khóa dòng phiên bằng `SELECT ... FOR UPDATE` → Tính tiền nguyên tử → Khấu trừ ví nếu chọn `WALLET` → Chuyển trạng thái phiên sang `ENDED` và thanh toán sang `CONFIRMED` → Cache kết quả vào bảng `idempotency_keys` → Trả về 200 OK.

---

## Chương 3 — Phát Triển An Toàn (Secure Development)

### 3.1. Xác thực An toàn (Authentication)
- Băm mật khẩu bằng thuật toán kháng tấn công GPU **Argon2id** với cấu hình chuẩn: bộ nhớ 64 MB, thời gian 3 lần lặp, độ song song 1 thread.
- Cookie phiên `cg_sid` có đầy đủ các cờ bảo vệ: `HttpOnly` (chống đánh cắp qua JS/XSS), `SameSite=Lax` (chống CSRF điều hướng), `Path=/`, và tiền tố `__Host-` khi chạy production.
- Hết hạn phiên tự động sau 8 giờ không hoạt động và thu hồi tức thì trong bảng `auth_sessions` khi người dùng đăng xuất.

### 3.2. Phân Quyền & Kiểm Soát Truy Cập Cấp Đối Tượng (RBAC & Object-Level Auth)
- Kiểm tra phân quyền tĩnh qua Decorator `@RequirePermissions(...)` được thực thi tại NestJS Guard.
- Kiểm tra ủy quyền cấp đối tượng (Object-Level Authorization): Khi khách hàng truy vấn thông tin ví hoặc phiên chơi, hệ thống so khớp `actor.customerId === resource.customerId`. Nếu không khớp, API trả về `404 Not Found` thay vì `403 Forbidden` để ngăn chặn kẻ tấn công dò quét sự tồn tại của ID khách hàng khác (chống IDOR enumeration).

### 3.3. Phòng Thủ Chống Tấn Công Web Phổ Biến
- **CSRF:** Cơ chế Double Submit Cookie với cờ `cg_csrf` khớp với header `X-CSRF-Token` trong mọi request thay đổi trạng thái (POST/PATCH/DELETE).
- **XSS:** Khung React tự động escape nội dung văn bản; cấu hình Content Security Policy (CSP) qua thư viện `helmet`.
- **SQL Injection:** Sử dụng Prisma ORM biên dịch câu truy vấn tham số hóa (Parameterized Queries); các hàm tìm kiếm tùy biến sử dụng escape ký tự đại diện `%` và `_`.
- **Brute Force:** Module `ThrottlerModule` kết hợp bộ đếm `failedLoginCount` trên bảng `users`: khóa tài khoản tạm thời 15 phút sau 5 lần đăng nhập sai liên tiếp.

### 3.4. Toàn Vẹn Dữ Liệu Tài Chính & Chống Trừ Tiền Kép
- Mọi giá trị tiền tệ đều là kiểu `BigInt` hoặc `Int` VND nguyên vẹn.
- Toàn bộ thao tác nạp ví và kết thúc phiên đều thực thi trong một `prisma.$transaction`.
- Cơ chế `Idempotency-Key` bảo vệ các giao dịch mạng không bị nhân đôi khi client tự động retry.

### 3.5. Bảo Mật Giao Tiếp Giữa Các Dịch Vụ (Service-to-Service Security)
- Các endpoint nội bộ (`/api/v1/internal/*`) yêu cầu Bearer token chuyên dụng với tiền tố `cgs_`.
- Guard nội bộ kiểm tra scope của token: Vision Worker chỉ có scope `vision:write` (không được đọc ví hay phiên chơi); Analytics Service có scope `analytics:write`.

---

## Chương 4 — Mô Hình Đe Dọa (Threat Model STRIDE)

Chi tiết bảng phân tích 8 mối đe dọa trọng yếu, biện pháp khắc phục và bài test chứng minh được lưu trữ đầy đủ tại [threat-model.md](threat-model.md). Bảng tóm tắt:

| Thành phần | Phân loại | Biện pháp giảm thiểu | Test kiểm chứng |
|---|:---:|---|---|
| Đăng nhập | Spoofing | Khóa tài khoản sau 5 lần sai liên tiếp | `auth.e2e-spec.ts` (SEC-05) |
| Cookie phiên | Tampering | HttpOnly, SameSite, CSRF Token kép | `auth.e2e-spec.ts` (SEC-10) |
| Quyết toán ví | Tampering / DoS | `SELECT ... FOR UPDATE`, Idempotency Key | `session-end.e2e-spec.ts` (SEC-07) |
| Phân quyền | Elevation | RBAC Decorator + Object Ownership | `pricing.e2e-spec.ts` (SEC-01) |
| API nội bộ | Spoofing | Service Bearer Token + Scopes | `rbac.e2e-spec.ts` (SEC-06) |

---

## Chương 5 — Cài Đặt & Giao Diện Người Dùng

Hệ thống cung cấp giao diện quản trị responsive, trực quan:
- **Sơ đồ phòng máy (`/floor`):** Hiển thị từng máy trạm dưới dạng card thẻ với 2 badge riêng biệt: Trạng thái phiên (Trống/Đang chạy) và Trạng thái quan sát Camera (EMPTY/OCCUPIED/UNKNOWN kèm nhãn `SIMULATED · DEMO`).
- **Quản lý khách hàng & Ví (`/customers`):** Tìm kiếm theo tên/SĐT, nạp ví có xác nhận tiền mặt, xem lịch sử giao dịch.
- **Trung tâm an ninh (`/security`):** Quản lý vòng đời cảnh báo (`OPEN` → `INVESTIGATING` → `RESOLVED`) và theo dõi nhật ký sự kiện kiểm toán (`system_events`).
- **Báo cáo phân tích (`/analytics`):** Trực quan hóa doanh thu, tỷ lệ lấp đầy máy, và biểu đồ cảnh báo theo thời gian.

---

## Chương 6 — Kết Quả Kiểm Thử Thực Tế

Toàn bộ hệ thống được kiểm thử tự động với tỷ lệ bao phủ cao:
- **Kiểm thử API E2E:** 26 test suites, **200/200 tests PASS (100%)** trong thời gian 28.2 giây.
- **Kiểm thử Web Unit:** 17 test files, **54/54 tests PASS (100%)**.
- **Kiểm thử bộ tiêu chí an ninh SEC-01 → SEC-10:** 10/10 tiêu chí ĐẠT, chi tiết tại [security-test-report.md](security-test-report.md).
- **Kiểm thử hiệu năng tải khói (NFR-06):** Đạt **909.91 req/sec**, độ trễ p50: **20 ms**, p95: **6.72 ms** (nội bộ), tỷ lệ lỗi **0.00%**.

---

## Kết Luận & Hướng Phát Triển

### 1. Kết quả đạt được
- Đã xây dựng thành công nền tảng phần mềm Cyber Game đáp ứng đầy đủ các yêu cầu nghiệp vụ và các tiêu chuẩn bảo mật nghiêm ngặt.
- Chứng minh tính toàn vẹn dữ liệu tài chính không thể bị phá vỡ trước các kịch bản tấn công song song và giả mạo gói tin.

### 2. Hướng phát triển trong tương lai
- Tích hợp xác thực hai yếu tố (2FA / TOTP) cho tài khoản quản trị viên.
- Mở rộng giao thức WebSocket mã hóa để đẩy dữ liệu sơ đồ máy thời gian thực thay cho cơ chế polling.
- Kết nối cổng thanh toán trực tuyến chính thức có chữ ký số (HMAC-SHA256).
