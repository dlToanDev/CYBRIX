# Task 1.4 — Events & Audit services + redaction

**Phase:** [PHASE 1 — Foundation & Web Security](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 1.3

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Create `src/modules/events/events.service.ts`, `events.controller.ts`, `src/modules/audit/audit.service.ts`, `src/common/util/redact.ts`; Test `src/common/util/redact.spec.ts`, `test/events.e2e-spec.ts`

**Interfaces — Produces:**
- `redact(value: unknown): unknown` — thay giá trị của key khớp `/pass(word)?|token|secret|cookie|authorization|csrf|card/i` bằng `"[REDACTED]"`, đệ quy, không mutate input.
- `EventsService.record(input: { eventType: EventType; severity?: Severity; source?: EventSource; actorId?: string; actorType?: ActorType; entityType?: string; entityId?: string; metadata?: object; occurredAt?: Date; eventId?: string }, tx?: Prisma.TransactionClient): Promise<SystemEvent>` — tự lấy `requestId`/`ip` từ CLS, `eventId` mặc định `evt_<ulid>`, metadata qua `redact`.
- `AuditService.log(input: { actorId: string; action: string; entityType: string; entityId: string; before?: object; after?: object }, tx?: Prisma.TransactionClient): Promise<void>` — ghi `audit_logs` **và** gọi `EventsService.record` cùng `tx`.
- `GET /api/v1/events?from&to&eventType&severity&source&limit&cursor` — quyền `events.read` (user) **hoặc** scope `events:read` (service); cursor theo `(occurred_at, id)` tăng dần (Task 4.2 dựa vào điều này).

- [ ] **Step 1: Failing tests**
```ts
expect(redact({ password: 'x', nested: { apiToken: 't' }, ok: 1 })).toEqual({ password: '[REDACTED]', nested: { apiToken: '[REDACTED]' }, ok: 1 });
it('record() trong tx bị rollback thì không còn event', ...)
it('GET /events phân trang cursor: 45 event, limit 20 → 3 trang, không trùng, không sót', ...)
it('Staff gọi GET /events → 403 và phát ACCESS_DENIED', ...)
```
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(api): events and audit services with redaction`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
