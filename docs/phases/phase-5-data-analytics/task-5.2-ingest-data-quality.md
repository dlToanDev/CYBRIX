# Task 5.2 — Ingest + data quality (UC-E01, E02)

**Phase:** [PHASE 5 — Data Analytics & Security Dashboard (học phần Phân tích dữ liệu)](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 5.1

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `cyberguard_analytics/{ingest,quality}.py`; Test `tests/test_ingest.py`, `tests/test_quality.py`

**Interfaces — Produces:**
- `load_events(paths: list[str]) -> DataFrame` (JSONL/CSV từ `process-logs.js`), parse `occurred_at` thành `datetime64[ns, UTC]`, dedup `event_id`.
- `quality_report(df) -> dict` — `{rows, duplicates_removed, missing_by_column, invalid_timestamps, unknown_event_types, time_range, events_by_source}`; ghi `docs/subjects/03-data-analytics/results/quality.json`.

- [x] **Step 1: Failing tests** — fixture có 2 dòng trùng, 1 timestamp hỏng, 1 event_type lạ → report đếm đúng và df loại đúng.
- [x] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(analytics): ingest and data quality`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [x] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [x] Validation + auth/permission (nếu liên quan)
- [x] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [x] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [x] UI (nếu có): loading / empty / error / success
- [x] Không secret trong code/log
- [x] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
