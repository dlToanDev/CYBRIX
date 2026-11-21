# Task 2.6 — Mở phiên (UC-B07, B05)

**Phase:** [PHASE 2 — Cyber Operations MVP](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 2.2, 2.3

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `src/modules/sessions/{sessions.controller,sessions.service}.ts`; Test `test/session-start.e2e-spec.ts`

**Interfaces — Produces:**
- `POST /gaming-sessions {stationId, customerId: string|null}` quyền `sessions.operate`, header `Idempotency-Key` khuyến nghị (nếu có thì dùng `withIdempotency`) → 201 `{ id, status:'ACTIVE', startedAt, priceSnapshotVnd, stationId, customerId }`.
- Luồng trong 1 tx: `SELECT … FROM stations WHERE id=$1 FOR UPDATE` → MAINTENANCE → 409 `STATION_IN_MAINTENANCE` → `getEffectiveRate(zone, now)` → insert (unique index bắt race → 409 `STATION_BUSY`) → `SESSION_STARTED` + audit → sau commit `StreamService.publish('station.updated', …)`.
- `GET /gaming-sessions?status&stationId&from&to&page&limit`, `GET /gaming-sessions/:id`.

- [ ] **Step 1: Failing tests**
```ts
it('TC-01: mở PC-08 rảnh → 201 ACTIVE, priceSnapshotVnd 10000, có SESSION_STARTED', ...)
it('TC-02: 2 staff mở PC-08 đồng thời (Promise.all) → một 201, một 409 STATION_BUSY; DB có 1 phiên mở', ...)
it('máy MAINTENANCE → 409 STATION_IN_MAINTENANCE', ...)
it('zone không có giá hiệu lực → 422 PRICING_NOT_FOUND', ...)
it('customerId không tồn tại → 404; Customer role gọi → 403', ...)
```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(api): start gaming session with concurrency guard`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
