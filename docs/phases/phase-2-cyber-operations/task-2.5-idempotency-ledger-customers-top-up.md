# Task 2.5 — Idempotency + Ledger + Customers + Top-up (UC-C01, C02, C03, C05)

**Phase:** [PHASE 2 — Cyber Operations MVP](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 2.1

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `src/common/util/idempotency.ts`, `src/modules/wallet/ledger.service.ts`, `src/modules/customers/*`, `src/modules/wallet/wallet.controller.ts`; Test `test/customers.e2e-spec.ts`, `test/topup.e2e-spec.ts`

**Interfaces — Produces:**
- `withIdempotency<T>(scope: string, key: string | undefined, requestBody: unknown, run: (tx) => Promise<{ status: number; body: T }>): Promise<{ status; body; replayed: boolean }>` — thiếu key → 400 `IDEMPOTENCY_KEY_REQUIRED`; key tồn tại + cùng sha256(body chuẩn hóa) → trả response cũ (`replayed: true`, header `Idempotent-Replayed: true`); khác hash → 422 `IDEMPOTENCY_KEY_REUSED`; chạy `run` + ghi record trong **cùng** transaction; race 2 request cùng key → bên thua bắt unique violation và đọc lại record.
- `LedgerService.apply(tx, { walletId, type, amountVnd /* âm = trừ */, referenceType, referenceId, idempotencyKey, actorId, paymentMethod? }): Promise<WalletTransaction>` — một câu `UPDATE wallet_accounts SET balance_vnd = balance_vnd + $amt, version = version + 1 WHERE id = $id AND balance_vnd + $amt >= 0 RETURNING balance_vnd`; 0 dòng → ném `InsufficientFundsError`. **Đây là chỗ duy nhất trong codebase được sửa `balance_vnd`.**
- `GET /customers?q=&page=&limit=` (tìm theo tên/sđt, `ILIKE` tham số hóa qua Prisma, `q` ≤ 50 ký tự), `POST /customers`, `GET/PATCH /customers/:id` (tạo khách → tạo ví số dư 0).
- `POST /wallets/:customerId/top-ups {amountVnd: int 1_000..10_000_000, method: 'CASH'|'DEMO_TRANSFER', cashReceivedConfirmed: true}` + `Idempotency-Key` → 201 `{ transaction, balanceVnd }`; `cashReceivedConfirmed !== true` → 422. Event `TOP_UP_CONFIRMED`, audit.

- [ ] **Step 1: Failing tests**
```ts
it('TC-05 / SEC-08: 2 lần cùng key cùng body → 1 bản ghi, số dư +50000 một lần, lần 2 replayed', ...)
it('2 request song song cùng key (Promise.all) → đúng 1 wallet_transaction', ...)
it('cùng key khác amount → 422 IDEMPOTENCY_KEY_REUSED', ...)
it('thiếu Idempotency-Key → 400', ...)
it('amountVnd 0 / -5 / 1.5 → 422', ...)
it('SEC-04: q="\' OR 1=1 --" trả 0 kết quả, không lỗi 500', ...)
it('SEC-03: display_name "<img src=x onerror=alert(1)>" lưu nguyên văn, API trả JSON Content-Type application/json', ...)
it('LedgerService.apply trừ quá số dư → InsufficientFundsError, số dư không đổi', ...)
```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(api): customers, idempotent wallet top-up, ledger`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
