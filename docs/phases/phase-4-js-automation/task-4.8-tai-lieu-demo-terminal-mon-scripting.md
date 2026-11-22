# Task 4.8 — Tài liệu & demo terminal môn Scripting

**Phase:** [PHASE 4 — JavaScript Automation (học phần Ngôn ngữ kịch bản)](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 4.1 → 4.7

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `scripts/README.md`, `docs/subjects/04-scripting-language/{README,design,usage,test-report}.md`

- [ ] **Step 1:** README: cài đặt, env, từng lệnh với ví dụ input/output thật (copy từ lần chạy), exit codes, cron.
- [ ] **Step 2: Verify gate Phase 4** — chạy lần lượt 6 lệnh spec §14.2, dán output thật; `node --test scripts/test` xanh; TC-12 xanh. Ghi `docs/phases/phase-4-js-automation/reports/phase-4.md`.
- [ ] **Step 3: Commit** `docs(scripts): usage and test report`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [x] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [x] Validation + auth/permission (nếu liên quan)
- [x] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [x] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [x] UI (nếu có): loading / empty / error / success
- [x] Không secret trong code/log
- [x] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
