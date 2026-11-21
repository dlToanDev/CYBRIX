# CyberGuard — Implementation Plan (Phase 0 → Phase 6)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Trạng thái mỗi task ghi bằng `TODO / IN_PROGRESS / DONE` ngay cạnh tiêu đề (DoD §20 của spec).

**Goal:** Xây dựng **một** hệ thống CyberGuard (Web an toàn + Xử lý ảnh + Phân tích log + JS scripting) chạy được end-to-end trên máy dev, phục vụ bảo vệ 4 học phần, theo đúng thứ tự P0 → P1 → P2.

**Architecture:** Monorepo npm workspaces. NestJS API là **nguồn sự thật duy nhất** cho phiên/tiền/quyền trên PostgreSQL (Prisma). React Web gọi REST + nhận SSE. Python Vision chỉ *quan sát ghế* và POST event qua service token; Node.js scripts *thu thập/chuyển đổi/tự động hóa* qua API; Python Analytics *phân tích dataset* và POST kết quả anomaly. Ngưỡng rule dùng chung một file `packages/shared-contracts/rules.json`.

**Tech Stack:** Node ≥ 22 LTS, npm workspaces · NestJS 10 + Prisma 5 + PostgreSQL 16 · argon2 · helmet · @nestjs/throttler · nestjs-cls · @nestjs/schedule · Jest + supertest · React 18 + Vite + TypeScript + Tailwind + React Router + TanStack Query + Recharts · Vitest + Testing Library + Playwright · Python 3.11 + OpenCV + ultralytics (YOLOv8n) + pytest · pandas + matplotlib + scikit-learn (P2) + jupyter · Node.js thuần ESM + node-cron + `node:test` · Docker Compose.

**Spec:** `CYBERGUARD_MASTER_SPEC.md` (nguồn chính) và `CYBERGUARD_AI_PROMPT.md` (quy tắc điều phối). Executor phải đọc cả hai cùng plan này. Khi plan và spec mâu thuẫn → spec thắng, ghi lại vào `docs/assumptions.md`.

---

## Global Constraints

Mọi task đều ngầm bao gồm các ràng buộc sau (trích nguyên văn giá trị từ spec):

- Tiền: **số nguyên VND**, cột kiểu `INTEGER`/`BIGINT`, **không float**; phí = `ceil(active_seconds × rate_per_hour / 3600)`.
- Ví: `balance_vnd >= 0` (CHECK constraint); **không cho số dư âm**; không đủ tiền → `payment_status=PENDING`.
- `wallet_transactions`, `audit_logs`, `system_events`: **append-only**, điều chỉnh bằng bản ghi bù (chặn UPDATE/DELETE bằng trigger DB).
- Mọi POST tạo/thanh toán giao dịch nhận header `Idempotency-Key` (bắt buộc với top-up và end session).
- Một máy tối đa **một** phiên `ACTIVE|PAUSED` — unique partial index ở DB.
- Bảng giá **snapshot** vào phiên lúc mở; sửa giá không sửa ngược phiên cũ.
- Enum: `seat_occupancy = EMPTY|OCCUPIED|UNKNOWN`; `gaming_session.status = ACTIVE|PAUSED|ENDED|CANCELLED`; `station.maintenance_status = NORMAL|MAINTENANCE`; `security_alert.status = OPEN|INVESTIGATING|RESOLVED|FALSE_POSITIVE`; `payment.status = PENDING|CONFIRMED|FAILED|REFUNDED`.
- `UNKNOWN` **không bao giờ** được suy thành `EMPTY`. `EMPTY` + có phiên **không tự đóng phiên**.
- Ngưỡng mismatch `SEAT_OCCUPIED_NO_SESSION` mặc định **180 giây**, cấu hình qua env `SEAT_MISMATCH_THRESHOLD_SECONDS`.
- Timestamp lưu **UTC ISO 8601**; UI hiển thị theo `Asia/Ho_Chi_Minh` (env `APP_TIMEZONE`).
- HTTP status: 401 thiếu xác thực · 403 thiếu quyền · 404 resource không truy cập được · 409 xung đột · 422 input không hợp lệ · 400 JSON hỏng · 429 rate limit. **Không trả stack trace/SQL/đường dẫn server.**
- Event log có `event_id`, `occurred_at`, `actor_id?`, `target/entity_id?`, `event_type`, `request_id`, `metadata` đã lọc bí mật.
- Không nhận diện khuôn mặt, không lưu ảnh mặt; không tuyên bố điều khiển/đo Online máy thật khi chưa có PC Agent.
- Cảnh báo = "cần kiểm tra", **không** kết luận gian lận; Staff **không** đóng cảnh báo bảo mật.
- Dữ liệu mô phỏng gắn nhãn `SIMULATED` / `DEMO` (trong DB `source`, trên UI badge).
- Không commit `.env`, secret, video riêng tư; mật khẩu demo chỉ trong seed local qua env, seed từ chối chạy khi `NODE_ENV=production`.
- Scripts: file `.js` thuần chạy độc lập, có `--help`, `--dry-run`, exit code 0/≠0, không log token.
- Không báo "đã chạy/đã đạt" nếu chưa thực thi lệnh; metric AI/analytics chỉ công bố sau khi đo.
- UI tiếng Việt, responsive desktop 1366px + tablet, có loading/empty/error/success, confirm cho thao tác tài chính, không nút trang trí.

## Quyết định công nghệ (ghi vào `docs/assumptions.md` ở Task 0.2)

| # | Quyết định (spec §21) | Chọn | Lý do ngắn |
|---|---|---|---|
| 1 | Package manager | **npm workspaces** | Có sẵn cùng Node, không thêm công cụ |
| 2 | ORM | **Prisma** + `prisma migrate`; partial index/CHECK/trigger viết SQL thô trong file migration | Schema dễ đọc cho báo cáo ERD, type-safe; hạn chế bù bằng raw SQL |
| 3 | Auth | **Cookie session phía server** (`auth_sessions`, cookie `cg_sid` HttpOnly, SameSite=Lax, Secure khi `COOKIE_SECURE=true`) + **CSRF double-submit** (`cg_csrf` + header `X-CSRF-Token`) | Revoke tức thì khi khóa tài khoản/đổi quyền, đơn giản hơn JWT refresh |
| 4 | Thanh toán MVP | Trả sau; khi kết thúc chọn `WALLET` (trừ ví nếu đủ) / `CASH` (nhân viên xác nhận đã thu) / `DEFERRED` | Theo spec §5 |
| 5 | Thời gian/tiền | UTC, VND integer, giá theo giờ, round-up 1 VND | Theo spec |
| 6 | Ghế | 1 máy ↔ 1 ghế (`seats.station_id` UNIQUE, nullable) | Theo spec |
| 7 | Seat event | `POST /api/v1/internal/seat-observations`, Bearer service token scope `seat:observe`, `event_id` UNIQUE | Theo spec |
| 8 | Mismatch | 180 s, env | Theo spec |
| 9 | Video test | Video nhóm tự quay có đồng ý / có license; không commit, đặt ở `datasets/samples/` (gitignored) | Quyền riêng tư |
| 10 | Analytics | Rule-first; Isolation Forest chỉ ở P2 | Theo spec |
| 11 | Deploy | Docker Compose local; production P2 | Theo spec |
| 12 | Realtime | **SSE** (`GET /api/v1/stream`) thay WebSocket | Một chiều server→client là đủ, ít phụ thuộc |
| 13 | Cảnh báo | Bảng `security_alerts` có `category = SECURITY | OPERATIONAL` | Staff xử lý OPERATIONAL, chỉ Admin xử lý SECURITY |

## Review Focus

Những tình huống spec ngụ ý nhưng dễ lọt test — mỗi dòng đã được gắn test vào task sở hữu:

1. **Top-up và end-session WALLET đồng thời trên cùng một khách** → số dư cuối = số dư đầu + nạp − phí, không âm, đúng 2 bản ghi ledger. (Test `concurrent topup and wallet settle keep balance consistent` — Task 2.7)
2. **`observed_at` lệch giờ/thiếu `Z`/ở tương lai** (camera đặt giờ local) → 422 nếu không có timezone hoặc > now+60s; event cũ hơn trạng thái hiện tại được lưu lịch sử nhưng **không** ghi đè current state. (Task 3.2)
3. **Camera ngừng gửi (process Python chết, không gửi được UNKNOWN)** → backend tự chuyển ghế của camera đó sang `UNKNOWN` sau `CAMERA_STALE_SECONDS` (mặc định 30) và phát `CAMERA_DISCONNECTED` đúng một lần. (Task 3.3)
4. **Customer đoán ID giao dịch/khách khác** (IDOR) trên mọi route có `:id` → 404, body không chứa dữ liệu của người khác. (Task 2.9)
5. **Script bị kill giữa chừng rồi chạy lại** → checkpoint chỉ được ghi sau khi output đã flush; lần chạy lại không nhân đôi dòng. (Task 4.2, 4.3)

---

## 1. Chia plan theo hệ con & lộ trình

Spec gồm 4 hệ con độc lập về kỹ thuật nhưng dùng chung DB/contract. Plan này là **master plan**; mỗi Phase tương ứng một sub-plan có thể giao cho người/agent riêng sau khi Phase 1–2 xong.

```mermaid
flowchart LR
  P0[Phase 0<br/>Phân tích & thiết kế] --> P1[Phase 1<br/>Foundation & Security]
  P1 --> P2[Phase 2<br/>Cyber Ops MVP]
  P2 --> P3[Phase 3<br/>Image Processing]
  P2 --> P4[Phase 4<br/>JS Automation]
  P4 --> P5[Phase 5<br/>Analytics & Security Dashboard]
  P3 --> P5
  P3 --> P6[Phase 6<br/>Integration & Defense]
  P5 --> P6
  P2 --> P1B[Backlog P1<br/>B11/B12/C07-C11/A08-A10]
  P1B -.-> P6
```

| Tuần (gợi ý) | Phase | Kết quả kiểm chứng (gate) |
|---|---|---|
| 1 | 0 | Docs Phase 0 đủ, 78 UC truy vết, không mâu thuẫn trạng thái/tiền |
| 2–3 | 1 | Login Admin/Staff, test 401/403/CSRF/rate limit xanh, README chạy từ clone sạch |
| 4–6 | 2 | Mở→đóng→thu tiền bằng Web; TC-01→TC-07, TC-14 xanh |
| 7–8 | 3 (song song 4) | Video demo sinh seat events + 1 mismatch alert; TC-09→TC-11; metric thật |
| 7–9 | 4 | CLI chạy từ terminal; TC-12 xanh |
| 10–11 | 5 | Dashboard thật, alert lifecycle; TC-08, TC-15; ≥5 nhóm bất thường |
| 12 | Backlog P1 | Tùy thời gian |
| 13–14 | 6 | Demo liên môn 8 bước lặp lại được, 4 báo cáo |

## 2. File structure (khóa quyết định phân rã)

```text
CYBRIX/                                   # = CyberGuard root
├── package.json                          # workspaces: apps/*, packages/*, scripts
├── docker-compose.yml                    # db (postgres:16), api (tùy chọn)
├── .env.example  .gitignore  .editorconfig  .nvmrc  README.md
├── .github/workflows/ci.yml
├── packages/shared-contracts/
│   ├── package.json                      # export JSON + TS types
│   ├── enums.json                        # mọi enum ở Global Constraints
│   ├── event-types.json                  # danh sách event_type spec §13.1 (+ severity mặc định)
│   ├── permissions.json                  # permission codes + role mapping
│   ├── rules.json                        # ngưỡng rule E04–E07/E09 (dùng chung JS & Python)
│   ├── schemas/seat-observation.schema.json
│   ├── schemas/system-event.schema.json
│   ├── schemas/anomaly-result.schema.json
│   └── src/index.ts                      # re-export typed
├── apps/api/
│   ├── prisma/schema.prisma  prisma/migrations/  prisma/seed.ts
│   ├── src/main.ts  src/app.module.ts
│   ├── src/config/env.ts                 # zod-validate env
│   ├── src/common/{guards,decorators,filters,interceptors,util}/
│   ├── src/modules/
│   │   ├── health/ auth/ users/ rbac/ events/ audit/
│   │   ├── zones/ stations/ pricing/ billing/ customers/ wallet/ payments/ sessions/
│   │   ├── floor/ stream/ dashboard/
│   │   ├── cameras/ seat-observations/ seat-monitor/
│   │   ├── anomalies/ alerts/ analytics/ automation/
│   └── test/                             # *.e2e-spec.ts (DB thật), helpers/
├── apps/web/
│   ├── src/api/ (client.ts, hooks/*)  src/auth/  src/layout/
│   ├── src/pages/{login,dashboard,floor,sessions,customers,stations,pricing,users,cameras,security,analytics,automation}/
│   ├── src/components/ (StatusBadge, ConfirmDialog, DataTable, EmptyState, ErrorState, DemoBadge, MoneyText)
│   └── e2e/*.spec.ts                     # Playwright
├── services/image-processing/
│   ├── pyproject.toml  configs/cam-a.yaml
│   ├── cyberguard_vision/{config,frames,detector,roi,tracker,publisher,simulate,run,evaluate,roi_tool}.py
│   └── tests/
├── services/data-analytics/
│   ├── pyproject.toml
│   ├── cyberguard_analytics/{synthetic,ingest,quality,features,rules,evaluate,publish,cli}.py
│   ├── notebooks/01_eda.ipynb 02_rules_evaluation.ipynb
│   └── tests/
├── scripts/                              # JS thuần — môn Ngôn ngữ kịch bản
│   ├── package.json  scheduler.config.json  README.md
│   ├── src/cli.js collect-logs.js process-logs.js sync-seats.js detect-rules.js
│   │   scheduler.js job-history.js generate-report.js backup-database.js
│   │   check-status.js send-alerts.js retry-jobs.js
│   ├── src/lib/{args,logger,http,jsonl,atomic-write,checkpoint,lock,rules}.js
│   └── test/ fixtures/
├── database/seeds/  database/fixtures/
├── datasets/synthetic/  datasets/samples/ (gitignored)  datasets/raw/ (gitignored)
└── docs/
    ├── README.md                         # mục lục docs
    ├── requirements.md  assumptions.md  architecture.md  implementation-plan.md  traceability.md
    ├── 00-overview/                      # spec gốc, repo audit, demo runbook, known limitations
    ├── phases/phase-0-analysis/ … phase-6-integration-defense/ backlog-p1/   # plan.md + reports/ từng phase
    ├── subjects/01-web-security/ 02-image-processing/ 03-data-analytics/ 04-scripting-language/   # tài liệu kỹ thuật + evidence theo môn
    ├── word/01-web-security/ … 04-scripting-language/   # báo cáo Word (.docx) nộp + outline + ảnh chèn
    ├── api/openapi.yaml  api/events.md  api/errors.md
    ├── diagrams/ (11 file spec §18)
    ├── ui/sitemap.md  ui/screens.md
    └── testing/test-plan.md
```

## 3. Hợp đồng dùng chung (mọi task tham chiếu)

**Error body** (mọi lỗi API):
```json
{ "error": { "code": "STATION_BUSY", "message": "Máy đang có phiên chơi", "requestId": "req_…", "details": [] } }
```
Mã lỗi: `UNAUTHENTICATED`, `FORBIDDEN`, `CSRF_INVALID`(403), `NOT_FOUND`, `VALIDATION_FAILED`(422), `BAD_REQUEST`(400), `RATE_LIMITED`(429), `IDEMPOTENCY_KEY_REQUIRED`(400), `IDEMPOTENCY_KEY_REUSED`(422, cùng key khác payload), `STATION_BUSY`(409), `STATION_IN_MAINTENANCE`(409), `PRICING_NOT_FOUND`(422), `PRICING_OVERLAP`(409), `SESSION_NOT_OPEN`(409), `INVALID_TRANSITION`(409), `SEAT_CAMERA_MISMATCH`(422), `INTERNAL`(500).

**Headers:** `X-Request-Id` (nhận hoặc sinh `req_<ulid>`, trả lại trong response), `Idempotency-Key` (UUID/≤64 ký tự), `X-CSRF-Token`, `Authorization: Bearer cgs_<token>` (service).

**Pagination:** `?limit=` (mặc định 20, tối đa 100) + `?cursor=` (opaque base64 `{occurredAt,id}`) → `{ items, nextCursor }`. List quản trị nhỏ dùng `?page=&limit=` → `{ items, total, page }`.

**Permission codes** (`packages/shared-contracts/permissions.json`):

| Code | ADMIN | STAFF | CUSTOMER |
|---|:-:|:-:|:-:|
| `users.read`, `users.manage`, `roles.manage` | ✓ | | |
| `zones.read`, `stations.read`, `pricing.read`, `seats.read`, `sessions.read` | ✓ | ✓ | |
| `zones.manage`, `stations.manage`, `pricing.manage`, `cameras.manage` | ✓ | | |
| `stations.maintenance`, `sessions.operate`, `customers.read`, `customers.manage`, `wallet.topup`, `payments.confirm`, `transactions.read.any`, `alerts.operational.manage` | ✓ | ✓ | |
| `wallet.adjust` (P1 refund), `events.read`, `audit.read`, `alerts.security.manage`, `analytics.read`, `automation.read` | ✓ | | |
| `self.read` (me, own transactions/sessions) | ✓ | ✓ | ✓ |

**Service scopes:** `seat:observe` (Vision, và service `seat-sync` của Task 4.4), `events:read` + `automation:write` + `anomaly:write` + `alerts:read` (Worker), `anomaly:write` + `events:read` (Analytics), `health:read`.

**Event types** (spec §13.1, `event-types.json`): `AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILED`, `AUTH_LOGOUT`, `ACCESS_DENIED`, `ROLE_CHANGED`, `USER_LOCKED`, `PRICE_CHANGED`, `SESSION_STARTED`, `SESSION_ENDED`, `SESSION_MOVED`, `TOP_UP_CONFIRMED`, `PAYMENT_CONFIRMED`, `REFUND_CONFIRMED`, `STATION_MAINTENANCE_CHANGED`, `CAMERA_CONFIG_CHANGED`, `SEAT_OCCUPANCY_CHANGED`, `SEAT_OCCUPIED_NO_SESSION`, `SEAT_EMPTY_WITH_SESSION`, `CAMERA_DISCONNECTED`, `ALERT_STATUS_CHANGED`, `SERVICE_UNHEALTHY`, `SCRIPT_STARTED`, `SCRIPT_FAILED`, `SCRIPT_COMPLETED`.

**`rules.json`** (giá trị spec §5 UC-E04/E05/E06):
```json
{
  "version": "1.0.0",
  "failed_login_burst":   { "threshold": 5, "window_seconds": 300, "group_by": ["actor_or_username", "ip"], "cooldown_seconds": 900, "severity": "HIGH" },
  "access_denied_burst":  { "threshold": 3, "window_seconds": 60,  "group_by": ["actor_id"], "cooldown_seconds": 300, "severity": "MEDIUM" },
  "off_hours_sensitive_change": { "event_types": ["ROLE_CHANGED", "PRICE_CHANGED"], "business_hours_local": ["07:00", "23:00"], "timezone": "Asia/Ho_Chi_Minh", "severity": "MEDIUM" },
  "seat_session_mismatch": { "min_duration_seconds": 180, "severity": "LOW" },
  "refund_repeat":        { "threshold": 3, "window_seconds": 86400, "group_by": ["actor_id"], "severity": "MEDIUM" }
}
```

---

## 4. Kế hoạch chi tiết theo phase

Mỗi phase là một file riêng trong `docs/phases/`:

| Phase | File | Học phần chính |
|---|---|---|
| 0 — Phân tích & thiết kế | [phases/phase-0-analysis/README.md](phases/phase-0-analysis/README.md) | Cả 4 |
| 1 — Foundation & Web Security | [phases/phase-1-foundation-security/README.md](phases/phase-1-foundation-security/README.md) | Web an toàn |
| 2 — Cyber Operations MVP | [phases/phase-2-cyber-operations/README.md](phases/phase-2-cyber-operations/README.md) | Web an toàn |
| 3 — Image Processing | [phases/phase-3-image-processing/README.md](phases/phase-3-image-processing/README.md) | Xử lý ảnh |
| 4 — JS Automation | [phases/phase-4-js-automation/README.md](phases/phase-4-js-automation/README.md) | Ngôn ngữ kịch bản |
| 5 — Analytics & Security Dashboard | [phases/phase-5-data-analytics/README.md](phases/phase-5-data-analytics/README.md) | Phân tích dữ liệu |
| Backlog P1 | [phases/backlog-p1/README.md](phases/backlog-p1/README.md) | Web an toàn |
| 6 — Integration & Defense | [phases/phase-6-integration-defense/README.md](phases/phase-6-integration-defense/README.md) | Cả 4 |

Tài liệu theo môn: `docs/subjects/<môn>/` · Báo cáo Word nộp: `docs/word/<môn>/`.

---

## Traceability P0 (tóm tắt — bản đầy đủ ở `docs/traceability.md`)

| UC | Task | Test chứng minh |
|---|---|---|
| A01–A03 | 1.5, 1.8 | `auth.e2e-spec` (SEC-05, SEC-10), `e2e/auth.spec` |
| A04–A06 | 1.6, 1.8 | `rbac.e2e-spec`, `users.e2e-spec` (TC-13) |
| A07 | 1.3, 1.4 | `db-constraints`, `events.e2e-spec` |
| B01–B03, B10 | 2.1, 2.2, 2.10 | `stations.e2e-spec` |
| B04, B05 | 2.8, 2.10 | `floor.e2e-spec`, `StationCard.test` |
| B06 | 2.3 | `pricing.e2e-spec` (TC-06, SEC-01) |
| B07 | 2.6 | `session-start.e2e-spec` (TC-01, TC-02) |
| B08, B09, C04, C05 | 2.4, 2.7 | `billing.spec`, `session-end.e2e-spec` (TC-03, TC-04, TC-14, SEC-07) |
| C01–C03 | 2.5 | `customers.e2e-spec`, `topup.e2e-spec` (TC-05, SEC-03, SEC-04, SEC-08) |
| C06 (P0 phần API) | 2.9 | `idor.e2e-spec` (TC-07, SEC-02) |
| D01, D02 | 3.1, 3.4, 3.9 | `cameras.e2e-spec`, `test_roi.py`, `RoiEditor.test` |
| D03–D05 | 3.5, 3.6 | `test_frames.py`, `test_tracker.py` |
| D06 | 3.2, 3.7 | `seat-observations.e2e-spec` (SEC-06), `test_publisher.py` |
| D07, D08 | 3.3, 3.9 | `seat-monitor.e2e-spec` (TC-09, TC-10, TC-11) |
| E01, E02 | 5.2, 4.2, 4.3 | `test_ingest.py`, `test_quality.py` |
| E03 | 5.5, 5.6 | `analytics.e2e-spec`, `AnalyticsPage.test` |
| E04–E07 | 4.5, 5.3 | `detect-rules.test.js`, `test_rules.py`, `test_parity.py` |
| E08 | 5.5, 5.6 | `alerts.e2e-spec` (TC-08, TC-15) |
| F01–F06 | 4.1–4.6 | `scripts/test/*` (TC-12) |
| SEC-09 | 1.7 | `https.e2e-spec` |

## Rủi ro chính & phương án

| Rủi ro | Ảnh hưởng | Phương án |
|---|---|---|
| Không có GPU, YOLO chậm | FPS thấp | YOLOv8n CPU, `process_fps=5`, resize 960px; ghi FPS thật |
| Chưa có video có đồng ý | Không đo được metric | Quay sớm từ tuần 6; trong lúc chờ dùng `simulate.py` (gắn SIMULATED), **không** công bố metric từ dữ liệu giả |
| Prisma không hỗ trợ partial index/exclusion/trigger | Mất ràng buộc khi `db push` | Chỉ dùng `prisma migrate`, cấm `db push`; test `db-constraints` bảo vệ |
| Rule JS và Python lệch nhau | Kết quả 2 môn mâu thuẫn | `rules.json` + fixture parity chung, CI chạy cả hai |
| Scope phình (78 UC) | Trễ hạn | Gate theo phase; P1 vào Backlog, P2 chỉ tài liệu |
| Flaky test concurrency | CI đỏ ngẫu nhiên | Lặp test race 20 lần cục bộ trước khi merge; dùng DB thật, không mock |
