# Task 2.7 — Kết thúc phiên + thanh toán (UC-B08, B09, C04, C05)

**Phase:** [PHASE 2 — Cyber Operations MVP](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 2.4, 2.5, 2.6

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `sessions.service.ts` (thêm `end`), `src/modules/payments/*`; Test `test/session-end.e2e-spec.ts`

**Interfaces:**
- Consumes: `calculateFee`, `computeActiveSeconds` (2.4), `LedgerService.apply`, `withIdempotency` (2.5).
- Produces: `POST /gaming-sessions/:id/end {paymentMethod: 'WALLET'|'CASH'|'DEFERRED', cashReceivedConfirmed?: boolean}` + `Idempotency-Key` bắt buộc → 200 `Settlement { sessionId, activeSeconds, priceSnapshotVnd, totalAmountVnd, paymentStatus: 'CONFIRMED'|'PENDING', payment: {id, method, status, amountVnd}, walletBalanceVnd?: number }`.
- Luồng 1 tx: `SELECT … FROM gaming_sessions WHERE id=$1 FOR UPDATE`; nếu `ENDED` → trả settlement đã lưu (200, `replayed: true`, **không** trừ lại) bất kể key; nếu không phải ACTIVE/PAUSED → 409 `SESSION_NOT_OPEN`. Tính phí. `WALLET`: khách NULL → 422; thử `LedgerService.apply(-fee)` → OK: payment CONFIRMED; `InsufficientFundsError` → payment `PENDING` method `DEFERRED`, response `paymentStatus:'PENDING'`, `amountDueVnd`. `CASH`: `cashReceivedConfirmed===true` bắt buộc → payment CONFIRMED `confirmed_by`. `DEFERRED` → PENDING. Fee 0 → không tạo payment, `paymentStatus:'CONFIRMED'`. Cập nhật session `ENDED`, `ended_at`, `active_seconds`, `total_amount_vnd`, `payment_status`, `closed_by`. Event `SESSION_ENDED` (+ `PAYMENT_CONFIRMED`), audit.
- `GET /gaming-sessions/:id/preview-settlement` (read-only, `sessions.operate`) → `{ activeSeconds, priceSnapshotVnd, estimatedAmountVnd, walletBalanceVnd? }` — dùng chung `calculateFee`, không ghi DB; UI dùng cho dialog kết thúc phiên.
- `POST /payments/:id/confirm {method: 'CASH', cashReceivedConfirmed: true}` + `Idempotency-Key` (quyền `payments.confirm`) → PENDING → CONFIRMED; đã CONFIRMED → trả kết quả cũ.
- Hook test lỗi: `SessionsService` nhận `FaultInjector` (DI token, no-op ngoài `NODE_ENV=test`) gọi `faultInjector.at('session.end.afterLedger')`.

- [ ] **Step 1: Failing tests**
```ts
it('TC-03: phiên 90 phút giá 10000, ví 50000, WALLET → total 15000, ví 35000, đúng 1 SESSION_CHARGE, 1 payment CONFIRMED', ...)  // started_at lùi 5400s bằng prisma update trong setup
it('TC-04 / SEC-07: 2 request end song song (key khác nhau) → cả hai 200, cùng totalAmount, ví chỉ trừ 1 lần', ...)
it('gửi lại end với cùng key → replayed, không bản ghi mới', ...)
it('ví 5000 < phí 15000 → paymentStatus PENDING, amountDueVnd 15000, số dư vẫn 5000 (không âm, không trừ một phần)', ...)
it('CASH thiếu cashReceivedConfirmed → 422, phiên vẫn ACTIVE', ...)
it('khách vãng lai + WALLET → 422', ...)
it('TC-14: fault sau ledger → 500 INTERNAL; phiên vẫn ACTIVE, số dư không đổi, không payment, không SESSION_ENDED', ...)
it('snapshot giá: đổi giá STD lên 20000 giữa phiên → phí vẫn tính 10000/giờ', ...)
it('Review Focus #1: top-up 20000 và end WALLET 15000 đồng thời, ví đầu 0 → kết quả cuối hợp lệ: (5000, CONFIRMED) hoặc (20000, PENDING); không âm; số ledger rows khớp', ...)
it('confirm payment PENDING bằng CASH → CONFIRMED; confirm lần 2 → replayed', ...)
```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(api): end session, settlement, payments`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
