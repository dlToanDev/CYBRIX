# Task 2.9 — Customer scope & IDOR (UC-C06 phần P0, SEC-02, TC-07)

**Phase:** [PHASE 2 — Cyber Operations MVP](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 2.5, 2.7

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `src/modules/me/*`, `src/modules/wallet/transactions.controller.ts`; Test `test/idor.e2e-spec.ts`

**Interfaces — Produces:** `GET /me` (role CUSTOMER kèm `customer`, `walletBalanceVnd`); `GET /me/transactions`, `GET /me/sessions`; `GET /transactions?customerId&type&from&to` (`transactions.read.any`); `GET /transactions/:id` — Customer chỉ thấy của mình, khác → **404** `NOT_FOUND` (không 403, không metadata).

- [ ] **Step 1: Failing tests**
```ts
it('TC-07 / SEC-02: customer01 GET /transactions/<id của customer02> → 404, body chỉ có error', ...)
it('customer01 GET /transactions?customerId=<02> → 403', ...)
it('Review Focus #4: duyệt mọi route GET có :id trong danh sách (customers, gaming-sessions, payments, transactions) với cookie customer01 + id của 02 → không trả 200', ...)
```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(api): customer self-scope and object-level authorization`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
