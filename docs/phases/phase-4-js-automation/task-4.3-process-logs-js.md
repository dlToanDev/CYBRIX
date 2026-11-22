# Task 4.3 — `process-logs.js` (UC-F02)

**Phase:** [PHASE 4 — JavaScript Automation (học phần Ngôn ngữ kịch bản)](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 4.1

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `src/process-logs.js`; Test `test/process-logs.test.js`, fixtures `test/fixtures/raw-mixed.jsonl`, `raw.csv`, `expected-normalized.jsonl`

**Interfaces — Produces:**
- `normalizeEvent(raw: object) -> { ok: true, value: NormalizedEvent } | { ok: false, reason: string }` — `NormalizedEvent = { event_id, event_type, occurred_at /* UTC ISO 'Z' */, actor_id|null, actor_type, entity_type|null, entity_id|null, request_id|null, severity, source, zone_code|null, metadata }`; timestamp có offset `+07:00` → đổi sang Z; thiếu offset → reject `NO_TIMEZONE`; `event_type` không thuộc `event-types.json` → reject; metadata qua redact.
- `processLogs({ input, output, format: 'jsonl'|'csv', dryRun }) -> { processed, skipped /* duplicate */, failed /* invalid */ }` streaming (không load toàn file), output atomic, kèm `<output>.summary.json` + `<output>.rejects.jsonl` (lý do từng dòng).
- CLI `logs:process --input=… --output=… [--format=csv]`; failed > 0 vẫn exit 0, nhưng `--strict` → exit 1.

- [ ] **Step 1: Failing tests** — fixture → output khớp `expected-normalized.jsonl` từng byte; dòng JSON hỏng → failed; event trùng → skipped; `+07:00` → `Z` đúng giờ; CSV có dấu phẩy trong quote parse đúng; file 100k dòng tạo trong test chạy với `--max-old-space-size=64` thành công (chứng minh streaming).
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(scripts): process-logs normalization`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [x] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [x] Validation + auth/permission (nếu liên quan)
- [x] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [x] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [x] UI (nếu có): loading / empty / error / success
- [x] Không secret trong code/log
- [x] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
