# Task 2.8 — Floor plan read model, Dashboard summary, SSE

**Phase:** [PHASE 2 — Cyber Operations MVP](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 2.6

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `src/modules/floor/*`, `src/modules/dashboard/*`, `src/modules/stream/*`; Test `test/floor.e2e-spec.ts`, `test/stream.e2e-spec.ts`

**Interfaces — Produces:**
- `GET /floor-plan` (`stations.read`) → `{ zones: [{ id, code, name, stations: [{ id, code, maintenanceStatus, session: null | { id, status, startedAt, customerName, priceSnapshotVnd, elapsedSeconds }, seat: null | { id, code, occupancy: 'EMPTY'|'OCCUPIED'|'UNKNOWN', confidence, lastObservedAt, source } }] }], generatedAt }` — ghế chưa có quan sát → `UNKNOWN`. Tối đa 3 truy vấn SQL (không N+1).
- `GET /dashboard/summary` → `{ stationsTotal, sessionsActive, sessionsPaused, stationsMaintenance, revenueTodayVnd (payments CONFIRMED hôm nay theo APP_TIMEZONE), openAlerts, isDemoData: true }`.
- `StreamService.publish(type: 'station.updated'|'seat.updated'|'alert.created'|'alert.updated', payload: object): void`; `GET /stream` (SSE, cần đăng nhập) gửi `event: <type>`, heartbeat comment mỗi 25 s.

- [ ] **Step 1: Failing tests** — floor-plan 24 máy, 2 zone, PC-08 có phiên sau khi mở; seat chưa quan sát = UNKNOWN; đếm query ≤ 3 (Prisma `$on('query')`); p95 < 300 ms trên 20 lần gọi (NFR-06, ghi số đo thật); SSE nhận `station.updated` trong ≤ 2 s sau khi mở phiên; Customer gọi floor-plan → 403.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(api): floor plan, dashboard summary, SSE stream`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
