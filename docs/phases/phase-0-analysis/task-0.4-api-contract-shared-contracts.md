# Task 0.4 — API contract + shared-contracts

**Phase:** [PHASE 0 — Phân tích, kiến trúc, quản trị phạm vi](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 0.2, 0.3

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Create `docs/api/openapi.yaml` (draft), `docs/api/events.md`, `docs/api/errors.md`, toàn bộ `packages/shared-contracts/*.json` và `schemas/*.schema.json` như mục 3.

- [ ] **Step 1:** OpenAPI 3.1 cho mọi route P0 ở spec §9 + `/me`, `/me/transactions`, `/payments/:id/confirm`, `/users/:id/lock`, `/users/:id/role`, `/stream`, `/dashboard/summary`, `/automation/runs` (POST service), `/security-alerts/:id` (PATCH). Mỗi route: security (cookie/csrf hoặc bearer scope), permission code, request/response schema, mã lỗi.
- [ ] **Step 2:** `seat-observation.schema.json` = ví dụ spec §9.1; `occupancy` enum, `confidence` 0..1, `observed_at` `format: date-time` bắt buộc có offset, `source` ∈ `CAMERA|VIDEO_DEMO|SIMULATED`, `schema_version` const `"1.0"`.
- [ ] **Step 3: Verify** `npx -y @redocly/cli@1 lint docs/api/openapi.yaml` → không error; `node -e "for (const f of ['enums','event-types','permissions','rules']) JSON.parse(require('fs').readFileSync('packages/shared-contracts/'+f+'.json'))"` → không lỗi.
- [ ] **Step 4: Commit** `docs: API and event contracts`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
