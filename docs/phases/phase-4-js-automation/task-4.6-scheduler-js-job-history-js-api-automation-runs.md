# Task 4.6 — `scheduler.js` + `job-history.js` + API automation runs (UC-F04, F12)

**Phase:** [PHASE 4 — JavaScript Automation (học phần Ngôn ngữ kịch bản)](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 4.1

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `scripts/src/scheduler.js`, `scripts/src/job-history.js`, `scripts/scheduler.config.json`; API: migration `0005_script_runs`, `apps/api/src/modules/automation/*`; Test `scripts/test/scheduler.test.js`, `apps/api/test/automation.e2e-spec.ts`

**Interfaces — Produces:**
- Bảng `script_runs(id, script_name, run_key UNIQUE, started_at, finished_at NULL, status ENUM RUNNING|SUCCEEDED|FAILED|SKIPPED, processed_count, failed_count, error_summary NULL (đã redact), host)`.
- API `POST /automation/runs` (scope `automation:write`, upsert theo `run_key`), `GET /automation/runs?scriptName&status&page` (`automation.read`). Phát `SCRIPT_STARTED|COMPLETED|FAILED`.
- `recordRun(fn: () => Promise<{processed, failed}>, { scriptName, runKey }) -> Promise<result>` — ghi RUNNING → SUCCEEDED/FAILED lên API **và** `tmp/job-history.jsonl` (API down → chỉ local, không làm job fail).
- `scheduler.config.json`: `[{ "name": "collect-logs", "cron": "*/5 * * * *", "command": "logs:collect", "args": [] }, { "name": "process-logs", "cron": "*/10 * * * *", … }, { "name": "detect-rules", "cron": "*/10 * * * *", "args": ["--post"] }, { "name": "health-check", "cron": "* * * * *" }, { "name": "daily-report", "cron": "5 0 * * *" }]` — timezone `Asia/Ho_Chi_Minh`.
- `startScheduler(config, { runner }) -> { stop() }` — mỗi job chạy bằng `child_process.spawn(process.execPath, ['src/cli.js', command, ...args])` (args mảng, không shell), lock theo tên job (chạy đè → ghi SKIPPED), timeout mặc định 10 phút → kill + FAILED; lỗi một job không dừng scheduler; `SIGINT` → chờ job đang chạy rồi thoát.
- `jobs:history --limit=20` in bảng từ API (fallback local).

- [ ] **Step 1: Failing tests** — job chậm 2 s với cron giả gọi 2 lần liền → lần 2 SKIPPED; job exit 1 → FAILED ghi history, scheduler vẫn chạy job khác; API trả 503 → history local vẫn có; API e2e: POST cùng run_key 2 lần → 1 dòng, status cập nhật; Staff GET /automation/runs → 403.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(scripts): scheduler, job history; feat(api): automation runs`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [x] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [x] Validation + auth/permission (nếu liên quan)
- [x] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [x] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [x] UI (nếu có): loading / empty / error / success
- [x] Không secret trong code/log
- [x] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
