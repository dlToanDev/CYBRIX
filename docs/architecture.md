# CyberGuard — Kiến trúc

## 1. Context (C4 mức 1)

```mermaid
flowchart LR
  subgraph People
    A[Admin]:::p
    S[Staff]:::p
    C[Customer]:::p
  end
  CG[[CyberGuard]]
  CAM[(Camera / video demo)]
  A -->|quản trị, bảo mật| CG
  S -->|vận hành quầy| CG
  C -->|xem dữ liệu của mình| CG
  CAM -->|khung hình| CG
  classDef p fill:#eef,stroke:#669
```

Ngoài hệ thống (không tích hợp trong MVP): ngân hàng/cổng thanh toán, email, PC Agent.

## 2. Container (C4 mức 2)

```mermaid
flowchart LR
  Web[React Web<br/>apps/web] -->|REST /api/v1 + cookie| API[NestJS API<br/>apps/api]
  API -->|SSE /api/v1/stream| Web
  API <--> DB[(PostgreSQL 16)]
  Video[Camera/Video] --> Vision[Python Vision<br/>services/image-processing]
  Vision -->|POST /internal/seat-observations<br/>Bearer seat:observe| API
  Worker[Node.js scripts<br/>scripts/] -->|GET /events · POST /automation/runs<br/>Bearer events:read, automation:write| API
  Worker -->|JSONL/CSV| DS[(datasets/)]
  DS --> Analytics[Python Analytics<br/>services/data-analytics]
  Analytics -->|POST /internal/anomalies<br/>Bearer anomaly:write| API
  Worker -->|POST /internal/anomalies| API
```

## 3. Ranh giới module — ai được ghi gì

| Thành phần | Được ghi | Không được |
|---|---|---|
| API · `LedgerService` | `wallet_accounts.balance_vnd`, `wallet_transactions` | — (điểm **duy nhất** sửa số dư) |
| API · `SessionsService` | `gaming_sessions`, `payments` | Không sửa số dư trực tiếp (gọi `LedgerService`) |
| API · `SeatObservationsService` / `SeatMonitorService` | `seat_observations`, `seat_current_states`, `system_events`, `security_alerts` (OPERATIONAL) | Không sửa phiên/tiền |
| Vision (Python) | Chỉ gọi `POST /internal/seat-observations` | Không truy cập DB, không gọi API phiên/tiền |
| Scripts (Node.js) | File trong `datasets/`, `tmp/`; `POST /automation/runs`, `POST /internal/anomalies` | Không truy cập DB trực tiếp (trừ `db:backup` đọc qua `pg_dump`), không sửa giá/số dư |
| Analytics (Python) | File kết quả; `POST /internal/anomalies` | Không sửa số dư/phiên |
| Web | Chỉ gọi API | Không quyết định quyền; ẩn nút chỉ là UX |

## 4. Module API (`apps/api/src/modules/`)

| Nhóm | Module | Ghi chú |
|---|---|---|
| Nền tảng | `health`, `auth`, `users`, `rbac`, `events`, `audit` | Phase 1 |
| Vận hành | `zones`, `stations`, `pricing`, `billing` (hàm thuần), `customers`, `wallet`, `payments`, `sessions`, `me` | Phase 2 |
| Hiển thị | `floor`, `dashboard`, `stream` (SSE) | Phase 2 |
| Thị giác | `cameras`, `seat-observations`, `seat-monitor` | Phase 3 |
| Phân tích | `anomalies`, `alerts`, `analytics`, `automation` | Phase 3–5 |

Common (`src/common/`): guards (`SessionAuthGuard`, `CsrfGuard`, `PermissionsGuard`, `ServiceTokenGuard`), decorators (`@Public`, `@RequirePermissions`, `@RequireScopes`, `@CurrentActor`), `AllExceptionsFilter`, request-id middleware (CLS), `redact`, `withIdempotency`.

## 5. Chiến lược toàn vẹn dữ liệu

| Rủi ro | Cơ chế |
|---|---|
| Hai phiên mở trên một máy | `UNIQUE INDEX uq_open_session_per_station ON gaming_sessions(station_id) WHERE status IN ('ACTIVE','PAUSED')` + `SELECT … FROM stations FOR UPDATE` |
| Kết thúc phiên hai lần | `SELECT … FROM gaming_sessions FOR UPDATE`; phiên `ENDED` → trả settlement đã lưu |
| Nạp/trừ trùng | `Idempotency-Key` → bảng `idempotency_records (scope, key)` + `wallet_transactions.idempotency_key UNIQUE` |
| Số dư âm / race trừ tiền | `UPDATE wallet_accounts SET balance_vnd = balance_vnd + $amt WHERE id=$id AND balance_vnd + $amt >= 0` + `CHECK (balance_vnd >= 0)` |
| Sửa/xóa lịch sử | Trigger `forbid_mutation()` trên `audit_logs`, `system_events`, `wallet_transactions` |
| Lỗi giữa chừng | Toàn bộ trong một `prisma.$transaction`; event/audit ghi cùng `tx`; SSE chỉ phát sau commit |
| Bảng giá chồng | `EXCLUDE USING gist (zone_id WITH =, tstzrange(starts_at, coalesce(ends_at,'infinity')) WITH &&)` |

## 6. Bảo mật

- Role/permission lấy từ session phía server, không tin `role` client gửi.
- 401 thiếu xác thực, 403 thiếu quyền (+ event `ACCESS_DENIED`), 404 cho đối tượng không thuộc quyền xem của Customer.
- `ValidationPipe` whitelist + forbidNonWhitelisted → 422; Prisma tham số hóa; React escaping + CSP (helmet); CORS allowlist; rate limit đăng nhập; HTTPS tùy chọn qua `ENFORCE_HTTPS`.
- Lỗi không trả stack/SQL; log server kèm `requestId`; metadata event qua `redact()`.

## 7. Realtime

SSE `GET /api/v1/stream` (cần đăng nhập). Sự kiện: `station.updated`, `seat.updated`, `alert.created`, `alert.updated`. Heartbeat comment mỗi 25 s. Web nhận sự kiện → invalidate query tương ứng.

## 8. Sơ đồ chi tiết

Xem `docs/diagrams/`: `system-context`, `usecase-*` (5 file), `erd`, `sequence-session-start`, `sequence-session-end`, `sequence-seat-event`, `activity-alert-investigation`, `state-machines`.
