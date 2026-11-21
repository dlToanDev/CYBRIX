# Task 1.1 — Monorepo, Docker, lint, CI

**Phase:** [PHASE 1 — Foundation & Web Security](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** Phase 0 xong

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Create `package.json` (root, `"workspaces": ["apps/*","packages/*","scripts"]`, scripts `lint`, `test`, `build`, `db:up`, `db:migrate`, `db:seed`), `docker-compose.yml` (service `db`: `postgres:16`, healthcheck `pg_isready`, volume, port `5432`, tạo DB `cyberguard` + `cyberguard_test` qua `infra/db/init.sql`), `.env.example` (mọi biến dùng trong plan, giá trị placeholder), `eslint.config.js`, `.prettierrc`, `.github/workflows/ci.yml` (service postgres, `npm ci`, lint, test API/web/scripts, pytest 2 service Python).

- [ ] **Step 1:** Tạo file như trên.
- [ ] **Step 2: Verify** `docker compose up -d db && docker compose ps` → `db` healthy; `npm install` thành công.
- [ ] **Step 3: Commit** `chore: monorepo, docker compose, CI`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
