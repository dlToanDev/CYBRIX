# Task 4.2 — `collect-logs.js` (UC-F01)

**Phase:** [PHASE 4 — JavaScript Automation (học phần Ngôn ngữ kịch bản)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 4.1, 1.4

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `src/collect-logs.js`; Test `test/collect-logs.test.js` (mock API bằng `node:http`), fixtures `test/fixtures/events-page-*.json`

**Interfaces:**
- Consumes: `GET /api/v1/events?cursor&limit=500&from&to` (Task 1.4, scope `events:read`).
- Produces: `collectLogs({ apiUrl, from?, to?, outDir = 'datasets/raw', checkpointPath = 'tmp/checkpoints/collect-logs.json', dryRun }) -> { pages, written, skippedDuplicate }`. Ghi `datasets/raw/events-<YYYYMMDD>.jsonl` (một dòng/event, nguyên schema API); dedup theo `event_id` (Set các id trong file ngày hiện có); **checkpoint `{cursor}` chỉ lưu sau khi trang đã ghi + fsync**.
- CLI: `logs:collect --from=2026-11-20 [--to] [--api] [--dry-run]` (dry-run: đếm, không ghi file/checkpoint).

- [ ] **Step 1: Failing tests**
```js
test('3 trang → ghi đủ 1200 dòng, checkpoint = cursor cuối')
test('TC-12: chạy lại → 0 dòng mới')
test('Review Focus #5: server lỗi 500 ở trang 2 (hết retry) → exit 1, file có trang 1, checkpoint = cursor trang 1; chạy lại → đủ dữ liệu, không trùng')
test('--dry-run không tạo file')
test('thiếu CG_WORKER_TOKEN → exit 2, thông báo không chứa giá trị env')
```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(scripts): collect-logs with cursor checkpoint`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
