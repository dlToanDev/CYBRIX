# Task 2.3 — Pricing (UC-B06)

**Phase:** [PHASE 2 — Cyber Operations MVP](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 2.1

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `src/modules/pricing/*`; Test `test/pricing.e2e-spec.ts`

**Interfaces — Produces:**
- `GET /pricing-rules?zoneId`, `POST /pricing-rules {zoneId, pricePerHourVnd: int>0 ≤ 1_000_000, startsAt, endsAt?}` (Admin). Tạo rule mới có `startsAt` sau rule mở (`ends_at NULL`) → trong cùng tx tự đóng rule cũ `ends_at = startsAt` (đây là UPDATE cho phép duy nhất; audit before/after). Chồng khác → 409 `PRICING_OVERLAP`. Phát `PRICE_CHANGED`.
- `PricingService.getEffectiveRate(zoneId: string, at: Date, tx?): Promise<{ ruleId: string; pricePerHourVnd: number }>` — không có → ném `PRICING_NOT_FOUND`.

- [ ] **Step 1: Failing tests**
```ts
it('TC-06 / SEC-01: Staff POST /pricing-rules → 403, có event ACCESS_DENIED, DB không đổi', ...)
it('pricePerHourVnd 10000.5 → 422; "10000" (string) → 422', ...)
it('getEffectiveRate trả rule đúng tại thời điểm trước/sau khi đổi giá', ...)
it('đổi giá → PRICE_CHANGED + audit_logs before/after', ...)
```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(api): pricing rules with effective windows`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
