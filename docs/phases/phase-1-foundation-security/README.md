# PHASE 1 — Foundation & Web Security

Đọc kèm [`docs/implementation-plan.md`](../../implementation-plan.md): Global Constraints, quyết định công nghệ, hợp đồng dùng chung (mục 3). Mọi task ở đây ngầm tuân theo các mục đó.

Test e2e của API chạy với Postgres thật: `npm run db:up`; global setup tạo schema mới `e2e_<timestamp>` trong DB `cyberguard_test`, chạy `prisma migrate deploy`, teardown xóa đúng schema đó (không dùng `migrate reset`). Mỗi file test tự seed qua `runSeed()`.

## Thứ tự làm & tiến độ

| # | Task | Phụ thuộc | Trạng thái | Ngày xong |
|---|---|---|---|---|
| 1.1 | [Monorepo, Docker, lint, CI](task-1.1-monorepo-docker-lint-ci.md) | Phase 0 xong | `DONE` | 2026-11-22 |
| 1.2 | [API skeleton — config, error filter, request-id, security headers, health](task-1.2-api-skeleton-config-error-filter-request-id-securi.md) | 1.1 | `DONE` | 2026-11-22 |
| 1.3 | [Schema identity + events/audit + seed](task-1.3-schema-identity-events-audit-seed.md) | 1.2 | `DONE` | 2026-11-22 |
| 1.4 | [Events & Audit services + redaction](task-1.4-events-audit-services-redaction.md) | 1.3 | `DONE` | 2026-11-22 |
| 1.5 | [Authentication (UC-A01, A02, A03) + CSRF + throttling](task-1.5-authentication-csrf-throttling.md) | 1.4 | `DONE` | 2026-11-22 |
| 1.6 | [RBAC, service tokens, quản lý tài khoản (UC-A04, A05, A06)](task-1.6-rbac-service-tokens-quan-ly-tai-khoan.md) | 1.5 | `DONE` | 2026-11-22 |
| 1.7 | [HTTPS enforcement (SEC-09)](task-1.7-https-enforcement.md) | 1.2 | `DONE` | 2026-11-22 |
| 1.8 | [Web shell + Login + Users page](task-1.8-web-shell-login-users-page.md) | 1.5, 1.6 | `DONE` | 2026-11-22 |

Cách làm: mở file task đầu tiên có phụ thuộc đã `DONE` → làm từng Step → chạy lệnh Verify → tick DoD → đổi `TODO` thành `DONE` ở cả file task lẫn bảng trên → commit.

## Điều kiện qua phase (gate)

- [x] Đăng nhập được Admin/Staff demo; endpoint phân quyền chạy và test 401/403/CSRF/rate limit xanh
- [x] Repo chạy được từ README trên một bản clone sạch
- [x] Không có secret bị commit

## Kết quả kiểm thử

Dán output thật của các lệnh test/verify vào thư mục [`reports/`](reports/) (mỗi task một file `task-<số>.md` hoặc một file tổng của phase).
