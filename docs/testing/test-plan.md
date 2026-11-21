# Test plan

**Môi trường:** Postgres 16 trong Docker (`localhost:55432`), DB test `cyberguard_test`; API e2e dùng DB thật (không mock DB); Web unit test Vitest + Testing Library; e2e Playwright chạy API + Web thật.

**Lệnh:** `npm run test` (toàn bộ), `npm -w apps/api run test` (unit), `npm -w apps/api run test:e2e`, `npm -w apps/web run test`, `npm -w apps/web run e2e`.

## 1. Test case nghiệp vụ (spec §16)

| ID | Case | Mong đợi | Test (file › tên) | Phase |
|---|---|---|---|---|
| TC-01 | Mở phiên PC-08 rảnh | ACTIVE, có giá snapshot, event log | `session-start.e2e-spec` › TC-01 | 2 |
| TC-02 | Hai nhân viên mở cùng máy đồng thời | Chỉ một phiên | `session-start.e2e-spec` › TC-02 | 2 |
| TC-03 | Kết thúc 90 phút giá 10.000/giờ | 15.000 VND, một giao dịch | `session-end.e2e-spec` › TC-03 | 2 |
| TC-04 | Gửi kết thúc phiên hai lần | Không tính tiền hai lần | `session-end.e2e-spec` › TC-04 | 2 |
| TC-05 | Nạp tiền cùng idempotency key hai lần | Cộng một lần | `topup.e2e-spec` › TC-05 | 2 |
| TC-06 | Staff sửa bảng giá bằng API | 403 | `pricing.e2e-spec` › TC-06 | 2 |
| TC-07 | Customer xem giao dịch người khác | Không truy cập được (404) | `idor.e2e-spec` › TC-07 | 2 |
| TC-08 | 5 login fail/5 phút | Log + alert, không trùng | `alerts.e2e-spec` › TC-08 | 5 |
| TC-09 | Ghế OCCUPIED không phiên 180 s | Mismatch event + cảnh báo | `seat-monitor.e2e-spec` › TC-09 | 3 |
| TC-10 | Camera disconnect | Ghế UNKNOWN + event camera | `seat-monitor.e2e-spec` › TC-10 | 3 |
| TC-11 | Ghế EMPTY nhưng phiên ACTIVE | Không tự đóng phiên | `seat-monitor.e2e-spec` › TC-11 | 3 |
| TC-12 | Script chạy lại cùng cursor/event | Không nhân đôi | `scripts/test/collect-logs.test.js`, `seat-observations.e2e-spec` | 3–4 |
| TC-13 | Đổi quyền Admin → Staff | Quyền cập nhật + audit | `users.e2e-spec` › TC-13 | 1 |
| TC-14 | DB lỗi khi settle | Rollback toàn bộ | `session-end.e2e-spec` › TC-14 | 2 |
| TC-15 | Admin xác minh alert | Lifecycle + note + audit | `alerts.e2e-spec` › TC-15 | 5 |

## 2. Test bảo mật (spec §11.2)

| ID | Kiểm thử | Mong đợi | Test | Phase |
|---|---|---|---|---|
| SEC-01 | Staff gọi endpoint sửa bảng giá | 403 + ACCESS_DENIED | `pricing.e2e-spec` › SEC-01 | 2 |
| SEC-02 | Customer truy cập giao dịch người khác | 404, không lộ metadata | `idor.e2e-spec` › SEC-02 | 2 |
| SEC-03 | Payload XSS | Lưu nguyên văn, trả JSON; UI escape | `customers.e2e-spec` › SEC-03, `CustomersPage.test` | 2 |
| SEC-04 | SQL injection trong tìm kiếm | Không đổi logic truy vấn | `customers.e2e-spec` › SEC-04 | 2 |
| SEC-05 | Login sai liên tiếp | Khóa tạm + 429 + log | `auth.e2e-spec` › SEC-05 | 1 |
| SEC-06 | API nội bộ không token service | 401/403 | `rbac.e2e-spec` › SEC-06 (Phase 1 stub), `seat-observations.e2e-spec` | 1, 3 |
| SEC-07 | Kết thúc phiên 2 lần | Một lần tính phí | `session-end.e2e-spec` › TC-04/SEC-07 | 2 |
| SEC-08 | Nạp tiền trùng key | Không cộng 2 lần | `topup.e2e-spec` › TC-05/SEC-08 | 2 |
| SEC-09 | Truy cập không HTTPS | 308 / 403 khi bật | `https.e2e-spec` | 1 |
| SEC-10 | Session hết hạn | 401 | `auth.e2e-spec` › SEC-10 | 1 |

## 3. Phi chức năng

| NFR | Kiểm chứng | Phase |
|---|---|---|
| NFR-01 | Toàn bộ test 401/403 ở trên | 1–2 |
| NFR-02 | TC-03/04/05/14, Review Focus #1 | 2 |
| NFR-03 | `health.e2e-spec`, header `X-Request-Id` | 1 |
| NFR-04 | TC-10, `test_tracker.py` | 3 |
| NFR-05 | Worker/Vision không có quyền vào phiên/tiền (test 403) | 3–4 |
| NFR-06 | `floor.e2e-spec` (≤ 3 query, p95 đo thật) | 2 |
| NFR-07 | Test UI loading/empty/error, hai badge riêng | 2 |
| NFR-08 | Clone sạch → README chạy được | 1 |
| NFR-09 | CI chạy toàn bộ | 1+ |
| NFR-10 | `redact.spec`, log không chứa password/token | 1 |

## 4. Kết quả

Kết quả chạy thật lưu tại `docs/phases/<phase>/reports/`.
