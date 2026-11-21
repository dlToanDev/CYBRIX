# Báo cáo Phase 1 — Foundation & Web Security

**Ngày:** 2026-11-22 · **Trạng thái:** DONE (8/8 task)

## Kết quả kiểm thử (output thật, chạy lại toàn bộ ở gate)

| Lệnh | Kết quả |
|---|---|
| `npm -w apps/api run test` | Test Suites 1 passed · **Tests 4 passed** |
| `npm -w apps/api run test:e2e` | Test Suites 9 passed · **Tests 66 passed** (Postgres 16 thật) |
| `npm -w apps/web run test` | Test Files 5 passed · **Tests 20 passed** |
| `npm -w apps/web run test:e2e` | Playwright Chromium · **4 passed** (API + DB thật) |
| `npm run build` | exit 0 (API tsc, Web vite: JS 223.8 kB / gzip 72.2 kB) |
| `npm run lint` | exit 0 (eslint + prettier) |
| Bản clone sạch (`git clone` → `npm ci` → build → lint → test) | đều exit 0 |
| Quét secret (giá trị PASSWORD/TOKEN trong `.env` so với file tracked) | 0 rò rỉ; `.env` không tracked |

Suite e2e API: `health`, `errors`, `db-constraints`, `events`, `auth`, `auth-rate-limit`, `rbac`, `users`, `https`.

## Yêu cầu bảo mật đã có test

| Mã | Nội dung | Test |
|---|---|---|
| SEC-05 | 10 req/phút/IP → 429; 5 lần sai → khóa 15 phút, lần 6 đúng mật khẩu vẫn 401, thông báo chung | `auth-rate-limit`, `auth` |
| SEC-06 | Service token: thiếu → 401, sai scope → 403, không tồn tại/revoke → 401; user không gọi được route service và ngược lại | `rbac` |
| SEC-09 | `ENFORCE_HTTPS`: GET → 308 https, ghi → 403 `HTTPS_REQUIRED`, HSTS chỉ khi bật | `https` |
| SEC-10 | Idle 30 phút / tuyệt đối 12 giờ → 401; logout, đổi mật khẩu, đổi role, khóa → revoke session | `auth`, `users` |
| CSRF | POST có cookie thiếu/sai `X-CSRF-Token` → 403 `CSRF_INVALID` | `auth` |
| TC-13 | Hạ Admin2 → STAFF: session cũ 401, đăng nhập lại 403, audit before/after | `users` |
| Append-only | UPDATE/DELETE/TRUNCATE `audit_logs`, `system_events` bị trigger chặn | `db-constraints` |
| Lộ thông tin | Lỗi không trả stack; metadata event qua `redact()`; không trả `password_hash` | `errors`, `redact.spec`, `auth`, `users` |

## Quyết định (ruling) trong phase
1. Test e2e dùng schema mới `e2e_<timestamp>` + `migrate deploy` thay vì `prisma migrate reset` (công cụ chặn reset khi không có đồng ý rõ ràng; cách này cũng không đụng dữ liệu khác).
2. Chính sách mật khẩu: ≥ 10 ký tự và **không chứa** username (chặt hơn "không trùng").
3. Một `AuthenticationGuard` toàn cục xử lý cả Bearer service token lẫn cookie session; `PermissionsGuard` kiểm permission/scope.
4. Route không khai báo quyền: mọi user đăng nhập vào được, service token thì không; service chỉ vào route có `@RequireScopes`.
5. HSTS chỉ gửi khi `ENFORCE_HTTPS=true`; redirect dùng `PUBLIC_BASE_URL` nếu có.
6. Trang đổi mật khẩu ở `/account` (traceability đã cập nhật).
7. Playwright 1.65.0, react-query 5.107.1 (bản mới nhất đã phát hành ≥ 2 tuần).

## Tồn đọng chuyển phase sau
- Trang `/security` (xem log) làm ở Phase 4 — API `GET /events` đã xong và có test.
