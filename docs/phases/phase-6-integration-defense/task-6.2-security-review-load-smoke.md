# Task 6.2 — Security review & load smoke

**Phase:** [PHASE 6 — Integration, Report & Defense](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 6.1

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `docs/subjects/01-web-security/{threat-model,security-test-report}.md`

- [x] **Step 1:** Threat model STRIDE cho: login, session/cookie, wallet/settle, internal endpoints, scripts token, camera source_ref, alert workflow — mỗi mối đe dọa → mitigation → test chứng minh (tên test).
- [x] **Step 2:** Chạy và dán output thật: `npm audit --omit=dev`, `pip-audit` (2 service), test SEC-01→SEC-10 (bảng PASS/FAIL), tùy chọn OWASP ZAP baseline `docker run zaproxy/zap-stable zap-baseline.py -t http://host.docker.internal:5173`.
- [x] **Step 3:** Load smoke: `npx autocannon -c 20 -d 20 http://localhost:3000/api/v1/floor-plan` (kèm cookie) → ghi p50/p95/err; mục tiêu NFR-06 không lỗi, p95 < 500 ms trên máy dev (ghi cấu hình máy).
- [x] **Step 4:** Sửa lỗi phát hiện (mỗi lỗi = 1 test hồi quy + commit riêng). **Step 5: Commit** `docs: threat model and security test report`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [x] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [x] Validation + auth/permission (nếu liên quan)
- [x] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [x] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [x] UI (nếu có): loading / empty / error / success
- [x] Không secret trong code/log
- [x] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
