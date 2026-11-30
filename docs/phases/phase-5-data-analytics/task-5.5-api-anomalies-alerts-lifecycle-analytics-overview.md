# Task 5.5 — API anomalies, alerts lifecycle, analytics overview (UC-E03, E08)

**Phase:** [PHASE 5 — Data Analytics & Security Dashboard (học phần Phân tích dữ liệu)](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 3.3, 4.5

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Migration `0006_anomalies`; `apps/api/src/modules/{anomalies,alerts,analytics}/*`; `cyberguard_analytics/publish.py`; Test `apps/api/test/{anomalies,alerts,analytics}.e2e-spec.ts`, `services/data-analytics/tests/test_publish.py`

**Interfaces — Produces:**
- Bảng `anomaly_results(id, rule_id, rule_version, group_key, source_event_ids text[], score numeric NULL, severity, detected_at, window_start, window_end, evidence jsonb, producer ENUM ANALYTICS|WORKER, idempotency_key UNIQUE)`.
- `POST /internal/anomalies` (scope `anomaly:write`, `Idempotency-Key`) body `Candidate` (+ `producer`) → lưu anomaly + `AlertsService.createIfAbsent({ alertKey: 'anomaly:'+rule_id+':'+group_key+':'+window_start, category: rule_id === 'seat_session_mismatch' ? 'OPERATIONAL' : 'SECURITY', … })`. Evidence: API tự nạp tối đa 50 `system_events` theo `source_event_ids` (id không tồn tại → bỏ, ghi `missing_event_ids`).
- `GET /security-alerts?status&category&severity&type&from&to&page`, `GET /security-alerts/:id` (kèm evidence + history), `PATCH /security-alerts/:id {status, note, assignedTo?}` — transition hợp lệ theo state machine Task 0.3, `RESOLVED|FALSE_POSITIVE` bắt buộc `note` ≥ 10 ký tự; category SECURITY cần `alerts.security.manage` (Staff → 403), OPERATIONAL cần `alerts.operational.manage`. Ghi `alert_status_history`, audit, event `ALERT_STATUS_CHANGED`, SSE `alert.updated`.
- `GET /analytics/overview?from&to&zone&severity&source&eventType` (`analytics.read`) → `{ kpis: { activeSessions, loginFailures, openAlerts, deniedRatio, seatMismatches }, eventsByHour: [{ hour, INFO, LOW, MEDIUM, HIGH, CRITICAL }], loginFailureHistogram: [{ bucket, count }], topAccounts: [{ masked, count }], alertResolution: { medianMinutes, p90Minutes }, isSimulatedIncluded }` — SQL aggregate trên `system_events`, mặc định 7 ngày, tối đa 31 ngày (vượt → 422).
  - *Cập nhật 2026-11-30:* khoảng nửa mở `[from, to)`; `from`/`to` dạng `YYYY-MM-DD` = ngày lịch Asia/Ho_Chi_Minh (`to` bao gồm trọn ngày), date-time có offset thì `to` loại trừ. Một bộ lọc dùng chung (`analytics/event-filter.ts`) áp dụng from/to/severity/source/zone/eventType cho KPI log, `eventsByHour`, histogram, `topAccounts`, `isSimulatedIncluded`; `eventType` được giao với loại sự kiện riêng của từng thống kê. `zone` = `zones.code`, suy ra qua thực thể của log (zone/station/seat/gaming_session/payment) vì `system_events` không lưu zone. `activeSessions`, `openAlerts` là trạng thái hiện tại; `alertResolution` chỉ theo thời gian tạo cảnh báo. Chi tiết: `docs/api/openapi.yaml`.
- Python `publish(candidates, api_url, token_env='CG_ANALYTICS_TOKEN') -> report`; CLI `python -m cyberguard_analytics.cli run --input … --publish`.

- [x] **Step 1: Failing tests**
```ts
it('POST /internal/anomalies 2 lần cùng key → 1 anomaly, 1 alert', ...)
it('TC-08: đăng nhập sai 5 lần/5 phút → collect → process → detect (pipeline test helper) → 1 alert SECURITY failed_login_burst; chạy lại pipeline → vẫn 1', ...)
it('TC-15: Admin OPEN→INVESTIGATING→RESOLVED với note → history 2 dòng, audit, resolved_by/resolved_at set', ...)
it('RESOLVED → OPEN → 409 INVALID_TRANSITION; RESOLVED thiếu note → 422', ...)
it('Staff PATCH alert SECURITY → 403; Staff PATCH alert OPERATIONAL → 200', ...)
it('analytics overview: range 40 ngày → 422; topAccounts không chứa username thật', ...)
```
- [x] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(api): anomalies, alert lifecycle, analytics overview`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [x] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [x] Validation + auth/permission (nếu liên quan)
- [x] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [x] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [x] UI (nếu có): loading / empty / error / success
- [x] Không secret trong code/log
- [x] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
