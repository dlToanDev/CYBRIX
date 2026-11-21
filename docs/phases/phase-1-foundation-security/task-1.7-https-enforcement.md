# Task 1.7 — HTTPS enforcement (SEC-09)

**Phase:** [PHASE 1 — Foundation & Web Security](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 1.2

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Create `src/common/interceptors/https-redirect.middleware.ts`; Test `test/https.e2e-spec.ts`

- [ ] **Step 1: Failing tests** — với `ENFORCE_HTTPS=true`, `TRUST_PROXY=1`: `GET` + `X-Forwarded-Proto: http` → 308 tới `https://…`; `POST` → 403; `X-Forwarded-Proto: https` → bình thường; `ENFORCE_HTTPS=false` → không ảnh hưởng. Khi bật: `Strict-Transport-Security` có mặt.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(api): optional https enforcement`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
