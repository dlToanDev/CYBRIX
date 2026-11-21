# Task 3.2 — Nhận quan sát ghế (UC-D06 phía API, D07, D08 phần ghi)

**Phase:** [PHASE 3 — Image Processing MVP (học phần Xử lý ảnh)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 3.1

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `src/modules/seat-observations/*`; Test `test/seat-observations.e2e-spec.ts`

**Interfaces — Produces:**
- `POST /internal/seat-observations` `@RequireScopes('seat:observe')`, body = 1 observation **hoặc** `{ observations: [...] }` (≤ 100), validate bằng `seat-observation.schema.json` (ajv) → 202 `{ results: [{ eventId, status: 'accepted'|'duplicate'|'stale'|'rejected', reason? }] }`.
- Quy tắc: `camera_id`/`seat_id` là **code** (`cam-a`, `S-08`); không có ROI `(camera, seat)` → `rejected SEAT_CAMERA_MISMATCH`; `observed_at` thiếu offset, > now+60 s, hoặc < now−24 h → rejected; event_id đã có → duplicate; `observed_at` < `seat_current_states.last_observed_at` → lưu với `is_stale=true`, không đổi current state. Đổi occupancy → cập nhật current state (`occupied_since` set khi chuyển sang OCCUPIED, null khi khác), event `SEAT_OCCUPANCY_CHANGED` (source VISION hoặc SIMULATED), `StreamService.publish('seat.updated')`, `cameras.last_seen_at = now`, `health = OK`.
- Service **không** có quyền đụng sessions/payments: test khẳng định token `vision` gọi `POST /gaming-sessions` → 403.

- [ ] **Step 1: Failing tests**
```ts
it('SEC-06: không token → 401; token worker không có seat:observe → 403', ...)
it('event hợp lệ → accepted, seat-states S-08 OCCUPIED, có SEAT_OCCUPANCY_CHANGED', ...)
it('TC-12 phía API: gửi lại cùng event_id → duplicate, 1 dòng seat_observations', ...)
it('Review Focus #2: observed_at "2026-11-22T10:00:00" (không Z) → rejected; now+5 phút → rejected', ...)
it('event cũ hơn current → stale, current state giữ nguyên', ...)
it('seat S-08 gửi từ cam-b không có ROI → rejected SEAT_CAMERA_MISMATCH', ...)
it('lặp OCCUPIED → OCCUPIED không tạo thêm SEAT_OCCUPANCY_CHANGED', ...)
it('token vision POST /gaming-sessions → 403', ...)
```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(api): internal seat observation ingestion`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
