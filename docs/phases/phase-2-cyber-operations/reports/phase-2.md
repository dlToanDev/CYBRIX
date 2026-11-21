# Báo cáo Phase 2 — Cyber Operations MVP

**Ngày:** 2026-11-22 · **Trạng thái:** DONE (10/10 task)

## Kết quả kiểm thử (output thật, chạy lại toàn bộ ở gate)

| Lệnh | Kết quả |
|---|---|
| `npm -w apps/api run test` | Test Suites 2 passed · **Tests 17 passed** (redact + billing 13) |
| `npm -w apps/api run test:e2e` | Test Suites 19 passed · **Tests 163 passed** (Postgres 16 thật) |
| `npm -w apps/web run test` | Test Files 11 passed · **Tests 39 passed** |
| `npm -w apps/web run test:e2e` | Playwright Chromium · **6 passed** (gồm `operations.spec.ts`) |
| `npm run build` / `npm run lint` | exit 0 / exit 0 |
| Redocly lint `docs/api/openapi.yaml` | valid (0 lỗi) |
| Lặp 3 lần các suite đồng thời (`session-end`, `session-start`, `topup`) | 40/40 cả 3 lần |

## Test case bắt buộc

| TC | Nội dung | Test |
|---|---|---|
| TC-01 | Mở PC-08 rảnh → ACTIVE, giá 10.000, SESSION_STARTED | `session-start.e2e-spec` |
| TC-02 | 2 staff mở PC-08 đồng thời → một 201, một 409 STATION_BUSY, DB 1 phiên mở | `session-start.e2e-spec` |
| TC-03 | 90 phút × 10.000 = 15.000; ví 50.000 → 35.000; 1 SESSION_CHARGE, 1 payment | `session-end.e2e-spec`, `billing.spec` |
| TC-04 / SEC-07 | 2 request kết thúc song song (khác key) → cùng tổng, ví trừ 1 lần | `session-end.e2e-spec` |
| TC-05 / SEC-08 | Nạp cùng Idempotency-Key 2 lần / 3 request song song → 1 giao dịch | `topup.e2e-spec` |
| TC-06 / SEC-01 | Staff sửa giá → 403 + ACCESS_DENIED, DB không đổi; UI không có nút | `pricing.e2e-spec`, `operations.spec.ts` |
| TC-07 / SEC-02 | customer01 xem giao dịch của customer02 → 404 chỉ có `error` | `idor.e2e-spec` |
| TC-14 | Lỗi giả lập sau ledger → 500; phiên vẫn ACTIVE, số dư/payment/event không đổi | `session-end.e2e-spec` |
| SEC-03 | Tên khách `<img onerror>` lưu nguyên văn, trả JSON | `customers.e2e-spec` |
| SEC-04 | `q="' OR 1=1 --"` và `q="%"` → 0 kết quả | `customers.e2e-spec` |
| Review Focus #1 | Nạp 20.000 song song với trừ 15.000 khi ví 0 → kết quả hợp lệ, không âm, ledger khớp số dư | `session-end.e2e-spec` |
| Review Focus #4 | Quét mọi route GET có `:id` với cookie customer01 → không 200 | `idor.e2e-spec` |

## Ràng buộc DB (test `db-operations.e2e-spec`)
Partial unique index 1 phiên mở/máy · CHECK số dư ≥ 0 · EXCLUDE chống chồng bảng giá (btree_gist) · CHECK giá 1–1.000.000 · `wallet_transactions` append-only (trigger) · CHECK amount ≠ 0 · PK `(scope, key)` cho idempotency.

## Hiệu năng (NFR-06, máy dev, 20 lần gọi `GET /floor-plan` qua HTTP)
p50 **4,1 ms** · p95 **5,0 ms** · max 7,1 ms (`tmp/perf-floor-plan.json`). Read model 1 truy vấn SQL.

## Quyết định (ruling) trong phase
1. `btree_gist` cài vào schema `public` để xóa schema test không kéo theo extension.
2. Thêm CHECK: giá ≤ 1.000.000, `ended_at` ⇔ ENDED/CANCELLED, payment > 0.
3. Mã máy/khu được trim + viết hoa trước khi kiểm regex (`pc-90` → `PC-90`).
4. Gán ghế cho máy sẽ bỏ gán ghế cũ của máy đó (1–1).
5. Đổi giá: chỉ tự đóng rule đang mở khi rule mới không có ngày kết thúc; còn lại chồng → 409 `PRICING_OVERLAP`. Thay đổi giá tuần tự hóa theo zone (`FOR UPDATE`).
6. Hash idempotency gồm `{customerId, body}` → cùng key cho khách khác → 422. Key 8–128 ký tự `[A-Za-z0-9_.:-]`.
7. Ví không đủ khi kết thúc phiên → payment `DEFERRED/PENDING`, không trừ một phần. `INSUFFICIENT_FUNDS` = 409.
8. Kết thúc phiên dùng khóa dòng phiên + `end_idempotency_key` (ENDED → trả settlement đã lưu bất kể key).
9. `Clock` có thể đóng băng trong test để TC-03 ra đúng 5400 giây.
10. "≤ 3 query" đo trên read model `FloorService` (HTTP còn có query xác thực của guard).
11. `openAlerts = 0` cho tới khi có bảng `security_alerts` (Phase 3–4); SSE `/stream` yêu cầu `stations.read`.
12. `GET /transactions/:id` gắn `self.read` + kiểm tra theo đối tượng; không thuộc quyền → 404 giống hệt "không tồn tại".
13. Thêm API `GET /payments`, `GET /payments/:id`, `PATCH /users/:id`, `PATCH /zones/:id`, `POST /internal/ping` vào OpenAPI.

## Bug phát hiện trong phase
- Web: dialog kết quả kết thúc phiên biến mất vì `floor-plan` làm mới làm `session = null` → drawer giữ bản chụp phiên đang kết thúc. Có test hồi quy (`FloorPage.test.tsx`), Playwright `operations.spec.ts` xanh.

## Tồn đọng
- Tạm dừng/tiếp tục phiên chưa có endpoint (billing đã hỗ trợ `pausedAt`); hủy phiên ở Backlog P1.
- Trạng thái ghế trên Floor luôn `UNKNOWN` cho tới Phase 3 (Vision).

## Review toàn branch (reviewer độc lập, model Opus)
Kết luận: **sẵn sàng merge sau khi sửa** — 0 Critical, 4 Important (đã sửa, mỗi lỗi có test đỏ → xanh):

| # | Lỗi | Sửa | Test |
|---|---|---|---|
| F1 | Đếm đăng nhập sai không atomic → đoán song song né khóa tài khoản | `UPDATE … SET failed_login_count = failed_login_count + 1 RETURNING` | `auth.e2e-spec` "10 lần sai song song vẫn khóa" |
| F2 | Cursor `/events` có thể bỏ sót event của transaction commit muộn | Consumer service chỉ nhận event cũ hơn 10 s (timeout tx 5 s) | `rbac.e2e-spec` "Review F2" |
| F3 | Danh sách nợ không phân biệt được; ví thiếu tiền bị ghi nợ âm thầm | `GET /payments` trả `stationCode`, `customerName`; UI hiện máy/khách + cảnh báo "Ví không đủ tiền — đã ghi nợ" | `session-end.e2e-spec`, `SessionsPage.test`, `EndSessionDialog.test` |
| F4 | 2 request mở phiên song song cùng key → 409 thay vì replay | `withIdempotency` kiểm tra lại bản ghi khi có lỗi | `session-start.e2e-spec` "Review F4" |

Sau sửa: API e2e **167/167**, API unit 17/17, Web unit **41/41**, Playwright 6/6, lint + build OK.
12 mục Minor ghi trong ledger để xử lý ở phase sau.
