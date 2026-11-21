# Task 4.4 — `sync-seats.js` (UC-F03)

**Phase:** [PHASE 4 — JavaScript Automation (học phần Ngôn ngữ kịch bản)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 4.1, 3.2

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `src/sync-seats.js`; Test `test/sync-seats.test.js`

**Interfaces:**
- Consumes: `POST /internal/seat-observations` batch (Task 3.2) — script dùng token có scope `seat:observe` riêng `CG_SEATSYNC_TOKEN` (seed thêm service `seat-sync`).
- Produces: `syncSeats({ input, apiUrl, batchSize = 50, dryRun }) -> { sent, accepted, duplicate, stale, rejected }`; validate từng dòng theo schema trước khi gửi (dòng lỗi → rejected local); checkpoint theo số dòng đã gửi thành công.
- CLI `seats:sync --input=./datasets/synthetic/seat-events.jsonl [--dry-run]`.

- [ ] **Step 1: Failing tests** — dry-run in số lượng, không gọi HTTP; chạy 2 lần với server giả ghi nhớ event_id → lần 2 toàn duplicate; 503 tạm thời → retry thành công; dòng thiếu `observed_at` → rejected local, không gửi.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(scripts): sync-seats`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
