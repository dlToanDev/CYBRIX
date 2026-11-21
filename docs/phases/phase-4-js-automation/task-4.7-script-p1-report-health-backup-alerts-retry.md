# Task 4.7 — Script P1 — report, health, backup, alerts, retry (UC-F07, F08, F09, F10, F11)

**Phase:** [PHASE 4 — JavaScript Automation (học phần Ngôn ngữ kịch bản)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 4.6

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `src/{generate-report,check-status,backup-database,send-alerts,retry-jobs}.js`; Test tương ứng trong `test/`

**Interfaces — Produces:**
- `report:daily --date=2026-11-21 --output=tmp/daily-report.md [--format=csv]` — đọc dataset normalized của ngày (theo giờ VN) → Markdown: tổng event theo loại/severity, số phiên, doanh thu demo (từ event `PAYMENT_CONFIRMED` metadata `amountVnd`), top rule; gắn nhãn "Dữ liệu mô phỏng" nếu có `source=SIMULATED`.
- `health:check [--targets=api,db,web,vision-spool]` — `Promise.allSettled` với timeout 3 s mỗi target → JSON `{ checkedAt, results: [{ name, ok, latencyMs, detail }] }`; có target lỗi → exit 1 và (nếu không dry-run) POST event `SERVICE_UNHEALTHY` qua `/automation/runs` metadata.
- `db:backup --output-dir=backups/` — `spawn('pg_dump', ['--format=custom', '--file', path, dbName], { env: {...PGHOST, PGUSER, PGPASSWORD từ env} })` (không bao giờ đặt mật khẩu trong args/log), tạo `<file>.sha256`, giữ N bản mới nhất (`--keep=7`); `--dry-run` chỉ in kế hoạch.
- `alerts:send --since=… --channel=console|webhook` — đọc `GET /security-alerts?status=OPEN&since` (scope mới `alerts:read` cho worker), adapter `webhook` POST tới `ALERT_WEBHOOK_URL` (mặc định **mock** ghi file `tmp/outbox/*.json`, ghi rõ SIMULATED); dedup theo alert id trong checkpoint.
- `jobs:retry --script=collect-logs --max=3` — đọc history FAILED gần nhất chưa retry, chạy lại tối đa `--max` lần với backoff; dùng `run_key` mới `<orig>-retry-<n>`.

- [ ] **Step 1: Failing tests** — report từ fixture khớp snapshot Markdown; health với 1 server chết → exit 1, kết quả còn lại vẫn có; backup: mock `spawn` kiểm tra args không chứa password, checksum đúng, xoay vòng giữ 7; alerts: chạy 2 lần → gửi 1 lần; retry: không vượt `--max`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(scripts): report, health check, backup, alerts, retry`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
