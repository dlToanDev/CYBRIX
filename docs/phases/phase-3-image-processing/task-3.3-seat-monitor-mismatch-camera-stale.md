# Task 3.3 — Seat monitor — mismatch & camera stale (UC-D08, D10 phía API)

**Phase:** [PHASE 3 — Image Processing MVP (học phần Xử lý ảnh)](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 3.2

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Migration `0004_alerts` (bảng `security_alerts` — định nghĩa đầy đủ ở Task 5.5, tạo sớm ở đây), `src/modules/seat-monitor/seat-monitor.service.ts`, `src/modules/alerts/alerts.service.ts` (phần create); Test `src/modules/seat-monitor/seat-monitor.e2e-spec.ts`

**Bảng `security_alerts`:** `id, alert_key UNIQUE (dedup), category ENUM SECURITY|OPERATIONAL, type, severity, status, anomaly_id NULL, entity_type, entity_id, summary, evidence jsonb, assigned_to NULL, resolution_note NULL, resolved_by NULL, resolved_at NULL, created_at, updated_at`; bảng `alert_status_history(alert_id, from_status, to_status, actor_id, note, at)` append-only.

**Interfaces — Produces:**
- `AlertsService.createIfAbsent(input: { alertKey; category; type; severity; entityType; entityId; summary; evidence; anomalyId? }, tx?): Promise<{ alert; created: boolean }>` — `INSERT … ON CONFLICT (alert_key) DO NOTHING`; created → `StreamService.publish('alert.created')`.
- `SeatMonitorService.tick(now: Date): Promise<{ mismatchesRaised: number; camerasMarkedStale: number; emptyWithSession: number }>` — chạy bằng `@Interval(SEAT_MONITOR_INTERVAL_MS=15000)`, nhận `now` để test xác định.
  - Ghế `OCCUPIED` với `now − occupied_since ≥ SEAT_MISMATCH_THRESHOLD_SECONDS` và máy của ghế không có phiên ACTIVE/PAUSED → event `SEAT_OCCUPIED_NO_SESSION` + alert OPERATIONAL `alertKey = mismatch:<seatId>:<occupied_since ISO>` (một alert mỗi lần ngồi).
  - Ghế `EMPTY` liên tục ≥ ngưỡng và có phiên ACTIVE → event `SEAT_EMPTY_WITH_SESSION` (severity INFO), **không** đụng phiên, không alert (chỉ hiển thị gợi ý trên Floor).
  - Camera `ACTIVE` có `last_seen_at < now − CAMERA_STALE_SECONDS` → mọi ghế của nó `UNKNOWN` (source giữ nguyên, confidence 0), `health=STALE`, event `CAMERA_DISCONNECTED` một lần (`alertKey = camera-stale:<cameraId>:<last_seen_at>`).

- [ ] **Step 1: Failing tests**
```ts
it('TC-09: OCCUPIED, không phiên: tick(+179s) → 0; tick(+180s) → 1 event + 1 alert; tick(+400s) → vẫn 1', ...)
it('ngồi lại lần 2 (EMPTY rồi OCCUPIED) → alert mới', ...)
it('OCCUPIED nhưng có phiên ACTIVE → không mismatch', ...)
it('TC-11: EMPTY + phiên ACTIVE quá ngưỡng → SEAT_EMPTY_WITH_SESSION, phiên vẫn ACTIVE, không payment', ...)
it('TC-10 / Review Focus #3: camera im lặng 31s → ghế của nó UNKNOWN (không EMPTY), 1 CAMERA_DISCONNECTED; tick tiếp → không thêm', ...)
it('UNKNOWN không bao giờ tạo SEAT_EMPTY_WITH_SESSION', ...)
```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(api): seat monitor for mismatch and stale cameras`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [x] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [x] Validation + auth/permission (nếu liên quan)
- [x] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [x] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [x] UI (nếu có): loading / empty / error / success
- [x] Không secret trong code/log
- [x] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
