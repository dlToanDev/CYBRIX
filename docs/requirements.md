# CyberGuard — Phân tích yêu cầu

> Nguồn: `CYBERGUARD_MASTER_SPEC.md` v1.0. Tài liệu này là bản phân tích để triển khai; khi mâu thuẫn, spec thắng và mâu thuẫn được ghi ở mục 7.

## 1. Mục tiêu có thể kiểm chứng

1. Nhân viên mở/kết thúc phiên và tính phí đúng, không nhân đôi khi có thao tác lặp.
2. Chủ Cyber theo dõi sơ đồ phòng máy, trạng thái ghế, phiên chơi và doanh thu trên Web.
3. AI nhận biết sự hiện diện của người tại vùng ghế trên video thử nghiệm, có `UNKNOWN` khi thiếu tin cậy.
4. Log thao tác nhạy cảm tra cứu được; pipeline dữ liệu sinh dashboard và cảnh báo có căn cứ.
5. JavaScript CLI chạy độc lập: thu thập, làm sạch, đồng bộ, báo cáo, lập lịch, sao lưu/kiểm tra dịch vụ.
6. Có kịch bản demo end-to-end và test cho tình huống bình thường/bất thường.

**Ngoài phạm vi MVP:** điều khiển/đo Online máy thật khi chưa có PC Agent; nhận diện khuôn mặt; thanh toán ngân hàng thật; tự kết luận gian lận; ML nặng/microservice phân tán; lưu mật khẩu/token/số thẻ thô.

## 2. Actor

| Actor | Loại | Diễn giải | Xác thực |
|---|---|---|---|
| Admin | Người | Chủ/quản trị cơ sở | Cookie session |
| Staff | Người | Nhân viên quầy | Cookie session |
| Customer | Người | Khách hàng, chỉ xem dữ liệu của mình | Cookie session |
| Camera AI Service | Hệ thống | Gửi quan sát ghế, không sửa phiên/giao dịch | Service token scope `seat:observe` |
| Analytics Service | Hệ thống | Đọc dataset được cấp, ghi kết quả phân tích | Service token `events:read`, `anomaly:write` |
| Automation Worker | Hệ thống | Script thu thập/đồng bộ/báo cáo/health | Service token `events:read`, `automation:write`, `anomaly:write`, `alerts:read` |
| PC Agent (P2) | Hệ thống | Heartbeat, trạng thái vật lý | Ngoài MVP |

## 3. Ma trận phân quyền

### 3.1. Theo tác vụ (spec §3)

| Tác vụ | Admin | Staff | Customer | Service |
|---|:-:|:-:|:-:|:-:|
| Xem sơ đồ máy/phiên | ✓ | ✓ | Chỉ thông tin cá nhân | AI chỉ ghế; Analytics đọc dữ liệu đã cấp |
| Mở/kết thúc phiên | ✓ | ✓ | — | — |
| Sửa bảng giá, cấu hình camera | ✓ | — | — | — |
| Nạp tiền/tạo đơn | ✓ | ✓ | — | — |
| Hoàn tiền, điều chỉnh số dư | ✓ | — | — | — |
| Xem dashboard bảo mật và audit log | ✓ | — | — | Analytics theo scope |
| Xem và xử lý cảnh báo vận hành ghế | ✓ | ✓ | — | Worker được tạo sự kiện |
| Xem/sửa hồ sơ cá nhân | ✓ | Theo nghiệp vụ | Chính mình | — |

### 3.2. Theo permission code (kiểm tra ở từng endpoint)

Nguồn máy đọc được: `packages/shared-contracts/permissions.json`.

| Code | ADMIN | STAFF | CUSTOMER |
|---|:-:|:-:|:-:|
| `users.read`, `users.manage`, `roles.manage` | ✓ | | |
| `zones.read`, `stations.read`, `pricing.read`, `seats.read`, `sessions.read` | ✓ | ✓ | |
| `zones.manage`, `stations.manage`, `pricing.manage`, `cameras.manage` | ✓ | | |
| `stations.maintenance`, `sessions.operate`, `customers.read`, `customers.manage`, `wallet.topup`, `payments.confirm`, `transactions.read.any`, `alerts.operational.manage` | ✓ | ✓ | |
| `wallet.adjust`, `events.read`, `audit.read`, `alerts.security.manage`, `analytics.read`, `automation.read` | ✓ | | |
| `self.read` | ✓ | ✓ | ✓ |

## 4. Danh mục 78 use case

Cột **Phase** = phase triển khai trong `docs/phases/`. Cột **Module** = module chính (API `apps/api/src/modules/*`, `vision`, `analytics`, `scripts`).

### A. Tài khoản & Web Security (11)

| ID | Chức năng | Actor | P | Phase | Module |
|---|---|---|---|---|---|
| UC-A01 | Đăng nhập hệ thống | Admin/Staff/Customer | P0 | 1 | auth |
| UC-A02 | Đăng xuất hệ thống | Người dùng | P0 | 1 | auth |
| UC-A03 | Đổi mật khẩu | Người dùng | P0 | 1 | auth |
| UC-A04 | Quản lý tài khoản nhân viên | Admin | P0 | 1 | users |
| UC-A05 | Quản lý vai trò và phân quyền RBAC | Admin | P0 | 1 | rbac |
| UC-A06 | Khóa/mở tài khoản | Admin | P0 | 1 | users |
| UC-A07 | Ghi audit log cho thao tác nhạy cảm | Backend | P0 | 1 | audit, events |
| UC-A08 | Tra cứu lịch sử đăng nhập/thao tác | Admin | P1 | 1 (cơ bản) / P1 | events |
| UC-A09 | Khôi phục mật khẩu | Người dùng | P1 | Backlog | auth |
| UC-A10 | Cấu hình chính sách phiên/bảo mật | Admin | P1 | Backlog | settings |
| UC-A11 | 2FA cho Admin | Admin | P2 | — | auth |

### B. Khu vực, máy, ghế & phiên sử dụng (16)

| ID | Chức năng | Actor | P | Phase | Module |
|---|---|---|---|---|---|
| UC-B01 | Quản lý khu vực phòng máy | Admin | P0 | 2 | zones |
| UC-B02 | Quản lý hồ sơ máy | Admin | P0 | 2 | stations |
| UC-B03 | Gán máy ↔ ghế | Admin | P0 | 2 | stations |
| UC-B04 | Xem sơ đồ phòng máy | Admin/Staff | P0 | 2 | floor |
| UC-B05 | Theo dõi trạng thái phiên theo máy | Admin/Staff | P0 | 2 | floor, sessions |
| UC-B06 | Cấu hình bảng giá | Admin | P0 | 2 | pricing |
| UC-B07 | Mở phiên chơi | Admin/Staff | P0 | 2 | sessions |
| UC-B08 | Kết thúc phiên chơi | Admin/Staff | P0 | 2 | sessions |
| UC-B09 | Tính phí thời gian sử dụng | Backend | P0 | 2 | billing |
| UC-B10 | Đánh dấu máy bảo trì | Admin/Staff | P0 | 2 | stations |
| UC-B11 | Chuyển máy giữa phiên | Staff | P1 | Backlog | sessions |
| UC-B12 | Tạm dừng/tiếp tục phiên | Staff | P1 | Backlog | sessions |
| UC-B13 | Xem lịch sử máy | Admin/Staff | P1 | Backlog | stations |
| UC-B14 | Đặt trước/giữ chỗ | Staff/Customer | P2 | — | — |
| UC-B15 | Theo dõi Online/Offline qua Agent thật | PC Agent | P2 | — | — |
| UC-B16 | Khóa/mở máy vật lý qua Agent thật | PC Agent/Staff | P2 | — | — |

### C. Khách, ví, giao dịch & dịch vụ (13)

| ID | Chức năng | Actor | P | Phase | Module |
|---|---|---|---|---|---|
| UC-C01 | Quản lý hồ sơ khách | Staff/Admin | P0 | 2 | customers |
| UC-C02 | Tìm khách hàng | Staff/Admin | P0 | 2 | customers |
| UC-C03 | Nạp tiền khách hàng | Staff/Admin | P0 | 2 | wallet |
| UC-C04 | Trừ tiền sử dụng máy | Backend | P0 | 2 | wallet, sessions |
| UC-C05 | Ghi thanh toán và lịch sử giao dịch | Staff/Backend | P0 | 2 | payments, wallet |
| UC-C06 | Tra cứu số dư/lịch sử theo quyền | Customer/Staff/Admin | P1 | 2 (API) / Backlog (UI) | me, wallet |
| UC-C07 | Quản lý sản phẩm/dịch vụ | Admin | P1 | Backlog | products |
| UC-C08 | Tạo đơn đồ ăn/uống | Staff | P1 | Backlog | orders |
| UC-C09 | Xử lý đơn hàng | Staff | P1 | Backlog | orders |
| UC-C10 | Hoàn tiền/điều chỉnh có phê duyệt | Admin | P1 | Backlog | wallet |
| UC-C11 | Báo cáo doanh thu & đối soát ca | Admin | P1 | Backlog | reports |
| UC-C12 | Gói giờ/ưu đãi | Admin | P2 | — | — |
| UC-C13 | Quản lý tồn kho | Staff/Admin | P2 | — | — |

### D. Giám sát ghế bằng xử lý ảnh (13)

| ID | Chức năng | Actor | P | Phase | Module |
|---|---|---|---|---|---|
| UC-D01 | Khai báo camera/video | Admin | P0 | 3 | cameras |
| UC-D02 | Gán vùng ROI cho từng ghế | Admin | P0 | 3 | cameras, vision |
| UC-D03 | Tiếp nhận khung hình | Camera AI | P0 | 3 | vision |
| UC-D04 | Phát hiện người | Camera AI | P0 | 3 | vision |
| UC-D05 | Suy ra ghế trống/có người/chưa rõ | Camera AI | P0 | 3 | vision |
| UC-D06 | Gửi quan sát ghế tới API | Camera AI | P0 | 3 | vision, seat-observations |
| UC-D07 | Hiển thị quan sát trên sơ đồ | Staff/Admin | P0 | 3 | web floor |
| UC-D08 | So khớp ghế với phiên chơi | Backend | P0 | 3 | seat-monitor |
| UC-D09 | Lọc nhiễu, ổn định trạng thái | Camera AI | P1 | 3 | vision |
| UC-D10 | Xử lý mất camera/ảnh lỗi | Camera AI | P1 | 3 | vision, seat-monitor |
| UC-D11 | Đánh giá Precision/Recall/F1, FPS | Nhóm phát triển | P1 | 3 | vision |
| UC-D12 | Lưu ảnh minh chứng có kiểm soát | Backend | P2 | — | — |
| UC-D13 | Giám sát nhiều camera | Camera AI | P2 | — | — |

### E. Phân tích dữ liệu và cảnh báo (13)

| ID | Chức năng | Actor | P | Phase | Module |
|---|---|---|---|---|---|
| UC-E01 | Nhận log cho phân tích | Analytics | P0 | 5 | analytics |
| UC-E02 | Chuẩn hóa, kiểm tra chất lượng dữ liệu | Analytics | P0 | 5 | analytics |
| UC-E03 | Dashboard bảo mật tổng quan | Admin | P0 | 5 | analytics API + web |
| UC-E04 | Phân tích đăng nhập thất bại | Analytics | P0 | 5 | rules |
| UC-E05 | Phân tích truy cập trái quyền/API | Analytics | P0 | 5 | rules |
| UC-E06 | Phát hiện chỉnh sửa quyền/bảng giá bất thường | Analytics | P0 | 5 | rules |
| UC-E07 | Phân tích lệch giữa camera và phiên chơi | Analytics | P0 | 5 | rules |
| UC-E08 | Xem, điều tra và đóng cảnh báo | Admin | P0 | 5 | alerts |
| UC-E09 | Phân tích hoàn tiền/điều chỉnh số dư | Analytics | P1 | 5 | rules |
| UC-E10 | Xu hướng sử dụng máy | Analytics | P1 | 5 | notebooks |
| UC-E11 | Xu hướng doanh thu theo thời gian/khu vực | Analytics | P1 | 5 | notebooks |
| UC-E12 | Lọc và xuất báo cáo log | Admin | P1 | Backlog | events |
| UC-E13 | ML bất thường nếu có dữ liệu phù hợp | Analytics | P2 | 5 (tùy chọn) | ml |

### F. JavaScript/Node.js scripting (12)

| ID | Chức năng | Script | P | Phase | Module |
|---|---|---|---|---|---|
| UC-F01 | Thu thập log | `collect-logs.js` | P0 | 4 | scripts |
| UC-F02 | Đọc/lọc/chuyển JSON-CSV | `process-logs.js` | P0 | 4 | scripts |
| UC-F03 | Đồng bộ trạng thái ghế qua API | `sync-seats.js` | P0 | 4 | scripts |
| UC-F04 | Lập lịch tác vụ | `scheduler.js` | P0 | 4 | scripts |
| UC-F05 | Kiểm tra quy tắc cảnh báo | `detect-rules.js` | P0 | 4 | scripts |
| UC-F06 | CLI hỗ trợ tham số | `cli.js` | P0 | 4 | scripts |
| UC-F07 | Tổng hợp báo cáo định kỳ | `generate-report.js` | P1 | 4 | scripts |
| UC-F08 | Sao lưu PostgreSQL an toàn | `backup-database.js` | P1 | 4 | scripts |
| UC-F09 | Health check API/dịch vụ | `check-status.js` | P1 | 4 | scripts |
| UC-F10 | Gửi thông báo cảnh báo | `send-alerts.js` | P1 | 4 | scripts |
| UC-F11 | Retry/idempotency cho tác vụ | `retry-jobs.js` | P1 | 4 | scripts |
| UC-F12 | Lưu lịch sử tác vụ | `job-history.js` | P1 | 4 | scripts |

**Tổng:** 11 + 16 + 13 + 13 + 13 + 12 = 78. P0 = 7 + 10 + 5 + 8 + 8 + 6 = **44**.

## 5. Use case trọng tâm (tiền / hậu điều kiện)

### UC-B07 — Mở phiên chơi
- **Tiền điều kiện:** Staff/Admin đã đăng nhập; máy `NORMAL`; không có phiên `ACTIVE/PAUSED` trên máy; zone có giá hiệu lực.
- **Luồng:** kiểm tra quyền → khóa dòng `stations` (FOR UPDATE) → kiểm tra bảo trì → lấy giá hiệu lực → insert phiên `ACTIVE` + `price_snapshot_vnd` → ghi `SESSION_STARTED` + audit → trả `session_id`, đẩy SSE.
- **Ngoại lệ:** bảo trì → 409 `STATION_IN_MAINTENANCE`; đã có phiên → 409 `STATION_BUSY`; không có giá → 422 `PRICING_NOT_FOUND`; yêu cầu lặp → unique partial index chặn.
- **Hậu điều kiện:** tối đa một phiên mở trên máy.

### UC-B08/B09 — Kết thúc phiên, tính phí
- **Tiền điều kiện:** phiên `ACTIVE/PAUSED`; header `Idempotency-Key`.
- **Quy tắc:** `fee = ceil(active_seconds × price_snapshot_vnd / 3600)`, số nguyên VND; trả sau; `WALLET` trừ ví nếu đủ, không đủ → `PENDING`, không trừ một phần, không âm; `CASH` cần nhân viên xác nhận đã thu.
- **Ngoại lệ:** hai yêu cầu đồng thời → một lần thanh toán; lỗi DB → rollback toàn bộ; đã kết thúc → trả kết quả cũ.
- **Ví dụ:** 90 phút × 10.000 VND/giờ = 15.000 VND.

### UC-C03 — Nạp tiền ví
- Số tiền nguyên dương; `cashReceivedConfirmed=true` mới ghi `CONFIRMED`; `wallet_transactions` + cập nhật số dư trong cùng transaction; `Idempotency-Key` duy nhất; audit; không xóa lịch sử.

### UC-D03→D08 — Quan sát ghế
- Khung hình → detect người → ROI → smoothing → event `{seat_id, occupancy, confidence, observed_at, camera_id}` → API xác thực token, kiểm tra ROI, thời gian, dedup.
- `OCCUPIED` không phiên ≥ 180 s → `SEAT_OCCUPIED_NO_SESSION` + cảnh báo vận hành; `EMPTY` có phiên → chỉ gợi ý; camera quá hạn → `UNKNOWN`.

### UC-E04→E06, E08 — Phát hiện bất thường & xử lý cảnh báo
- Rule: ≥5 login fail/5 phút; ≥3 ACCESS_DENIED/1 phút; đổi quyền/giá ngoài 07:00–23:00; hoàn tiền lặp.
- Alert lifecycle `OPEN → INVESTIGATING → RESOLVED | FALSE_POSITIVE`; Staff không đóng cảnh báo bảo mật; mọi thao tác được log.

### UC-F01/F02/F04/F06 — CLI JavaScript
- `--help`, `--dry-run`, `--from`, `--to`, `--output`, `--format`; checkpoint, dedup theo `event_id`; `processed/skipped/failed`; exit code ≠ 0 khi lỗi; scheduler có lock.

## 6. Yêu cầu phi chức năng

| ID | Yêu cầu | Kiểm chứng |
|---|---|---|
| NFR-01 | Bảo mật | Endpoint ghi có auth + RBAC; test 401/403 |
| NFR-02 | Toàn vẹn tài chính | Không double debit/top-up khi request lặp |
| NFR-03 | Dễ quan sát | Log, request ID, job status, health |
| NFR-04 | Độ tin cậy AI | Mất video → UNKNOWN, không EMPTY |
| NFR-05 | Khả năng phục hồi | Worker lỗi không làm sai giao dịch Web |
| NFR-06 | Hiệu năng demo | Pagination; sơ đồ 24 máy tải ổn định |
| NFR-07 | UX | Loading/empty/error, keyboard/focus, hai trạng thái ghế/phiên |
| NFR-08 | Dễ triển khai | `.env.example`, seed, migration, README |
| NFR-09 | Tính kiểm thử | Unit/integration/e2e luồng chính + scripts + AI |
| NFR-10 | Quyền riêng tư | Không giữ bí mật/dữ liệu mặt trong log; giới hạn retention video |

## 7. Mâu thuẫn & cách xử lý (đã quyết)

| # | Mâu thuẫn / chỗ chưa rõ | Quyết định |
|---|---|---|
| 1 | Lệch ghế–phiên ở D08 (Backend), E07 (Analytics), F05 (Script) | **D08:** job realtime trong API tạo event + cảnh báo vận hành. **E07:** thống kê hồi cứu trên dataset. **F05:** rule offline sinh candidate, POST qua `anomaly:write`. Không bên nào sửa phiên. |
| 2 | "Staff xử lý cảnh báo vận hành" vs "Staff không đóng cảnh báo bảo mật" | `security_alerts.category = SECURITY | OPERATIONAL`; Staff chỉ chuyển trạng thái OPERATIONAL. |
| 3 | Khách vãng lai | `customer_id` NULL; chỉ `CASH`/`DEFERRED`, không `WALLET`. |
| 4 | Ví không đủ tiền | Không trừ một phần; toàn bộ `PENDING`, thu sau qua `POST /payments/:id/confirm`. |
| 5 | UC-A01 cho Customer là P0 nhưng `/my-account` là P1 | P0 có `GET /me`, `GET /me/transactions`, `GET /me/sessions` (phục vụ SEC-02/TC-07); UI portal ở P1. |
| 6 | UC-A08 P1 nhưng `/security` P0 cần xem log | P0 có `GET /events` lọc cơ bản; tra cứu nâng cao/xuất CSV ở P1. |
| 7 | Bảo trì khi máy đang có phiên | 409 `STATION_BUSY`. |
| 8 | Bảng giá chồng thời gian hiệu lực cùng zone | Tạo giá mới tự đóng giá đang mở; chồng khác → 409 `PRICING_OVERLAP`. |
| 9 | SEC-09 HTTPS khi dev local không có TLS | `ENFORCE_HTTPS=true` + `trust proxy`; `X-Forwarded-Proto: http` → 308 (GET) / 403 (ghi). |
| 10 | `audit_logs` và `system_events` trùng vai trò | `audit_logs` lưu before/after entity; mọi hành động audit cũng phát `system_event` (dataset analytics). |
| 11 | Spec §7.2 đặt tài liệu môn ở `docs/0x-*/` | Dời vào `docs/subjects/0x-*/`; báo cáo Word ở `docs/word/0x-*/`. |
| 12 | Hủy phiên (`CANCELLED`) không có UC riêng | Chỉ Admin, chỉ khi `active_seconds < 60` và chưa thu tiền — triển khai cùng Backlog P1. |

## 8. User stories MVP

US-01 → US-10 như spec Phụ lục A; ánh xạ: US-01→B01/B02, US-02→B04/B05, US-03→B07, US-04→B08/B09/C04, US-05→A04/A05, US-06→C03/C05, US-07→D07/D08, US-08→E03/E04/E08, US-09→F01/F02, US-10→E03/E08.
