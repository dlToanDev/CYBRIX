# Task 2.4 — Billing thuần (UC-B09)

**Phase:** [PHASE 2 — Cyber Operations MVP](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 1.2 (module thuần, làm song song được)

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Create `src/modules/billing/billing.ts`; Test `src/modules/billing/billing.spec.ts`

**Interfaces — Produces:**
- `computeActiveSeconds(startedAt: Date, endedAt: Date, totalPausedSeconds: number, pausedAt?: Date | null): number` — `floor((ended − started)/1000) − totalPaused − (pausedAt ? ended − pausedAt : 0)`, kẹp ≥ 0.
- `calculateFee(activeSeconds: number, ratePerHourVnd: number): number` — `Math.ceil(activeSeconds * ratePerHourVnd / 3600)`; ném `RangeError` nếu tham số không phải số nguyên ≥ 0 (rate > 0). Tính bằng `BigInt` nội bộ để không mất chính xác.

- [ ] **Step 1: Failing tests**
```ts
expect(calculateFee(5400, 10000)).toBe(15000);   // TC-03: 90 phút
expect(calculateFee(1, 10000)).toBe(3);          // ceil(2.78)
expect(calculateFee(0, 10000)).toBe(0);
expect(calculateFee(3600, 15000)).toBe(15000);
expect(() => calculateFee(10, 100.5)).toThrow(RangeError);
expect(() => calculateFee(-1, 10000)).toThrow(RangeError);
expect(computeActiveSeconds(t0, t0+5400s, 600)).toBe(4800);
expect(computeActiveSeconds(t0, t0+100s, 0, t0+40s)).toBe(40);   // đang PAUSED lúc kết thúc
```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(api): billing calculation`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
