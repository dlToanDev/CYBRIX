# Traceability — UC → UI → API → DB → service/test → học phần

Cập nhật mỗi khi một task xong. Cột **Trạng thái** theo `docs/phases/*/README.md`.

| UC | UI | API | DB | Service / Test | Học phần | Trạng thái |
|---|---|---|---|---|---|---|
| UC-A01 | `/login` | `POST /auth/login` | users, auth_sessions, system_events | AuthService · `auth.e2e-spec` | Web | TODO |
| UC-A02 | user menu | `POST /auth/logout` | auth_sessions | AuthService · `auth.e2e-spec` | Web | TODO |
| UC-A03 | `/change-password` | `POST /auth/change-password` | users, auth_sessions | AuthService · `auth.e2e-spec` | Web | TODO |
| UC-A04 | `/users` | `GET/POST /users` | users | UsersService · `users.e2e-spec` | Web | TODO |
| UC-A05 | `/users` | `PATCH /users/:id/role`, `GET /roles` | roles, permissions, role_permissions | UsersService · `users.e2e-spec` (TC-13) | Web | TODO |
| UC-A06 | `/users` | `POST /users/:id/lock`, `/unlock` | users, auth_sessions | UsersService · `users.e2e-spec` | Web | TODO |
| UC-A07 | `/security` (log) | `GET /events` | audit_logs, system_events | AuditService, EventsService · `db-constraints`, `events.e2e-spec` | Web | TODO |
| UC-B01 | `/stations` | `GET/POST /zones` | zones | ZonesService · `stations.e2e-spec` | Web | TODO |
| UC-B02 | `/stations` | `GET/POST/PATCH /stations` | stations | StationsService · `stations.e2e-spec` | Web | TODO |
| UC-B03 | `/stations` | `PUT /stations/:id/seat` | seats | StationsService · `stations.e2e-spec` | Web | TODO |
| UC-B04 | `/floor` | `GET /floor-plan` | stations, seats, gaming_sessions | FloorService · `floor.e2e-spec` | Web | TODO |
| UC-B05 | `/floor`, `/sessions` | `GET /floor-plan`, `GET /gaming-sessions`, SSE | gaming_sessions | FloorService · `floor.e2e-spec`, `stream.e2e-spec` | Web | TODO |
| UC-B06 | `/pricing` | `GET/POST /pricing-rules` | pricing_rules | PricingService · `pricing.e2e-spec` (TC-06, SEC-01) | Web | TODO |
| UC-B07 | `/floor` dialog | `POST /gaming-sessions` | gaming_sessions | SessionsService · `session-start.e2e-spec` (TC-01, TC-02) | Web | TODO |
| UC-B08 | `/floor`, `/sessions` dialog | `POST /gaming-sessions/:id/end` | gaming_sessions, payments | SessionsService · `session-end.e2e-spec` (TC-03, TC-04, TC-14) | Web | TODO |
| UC-B09 | — | (nội bộ) | — | `billing.spec` | Web | TODO |
| UC-B10 | `/floor`, `/stations` | `POST /stations/:id/maintenance` | stations | StationsService · `stations.e2e-spec` | Web | TODO |
| UC-C01 | `/customers` | `GET/POST/PATCH /customers` | customers, wallet_accounts | CustomersService · `customers.e2e-spec` | Web | TODO |
| UC-C02 | `/customers` | `GET /customers?q=` | customers | CustomersService · `customers.e2e-spec` (SEC-04) | Web | TODO |
| UC-C03 | `/customers` dialog | `POST /wallets/:id/top-ups` | wallet_transactions, idempotency_records | LedgerService · `topup.e2e-spec` (TC-05, SEC-08) | Web | TODO |
| UC-C04 | — | (trong end session) | wallet_transactions | LedgerService · `session-end.e2e-spec` | Web | TODO |
| UC-C05 | `/sessions` | `POST /payments/:id/confirm`, `GET /transactions` | payments, wallet_transactions | PaymentsService · `session-end.e2e-spec` | Web | TODO |
| UC-D01 | `/cameras` | `GET/POST /cameras` | cameras | CamerasService · `cameras.e2e-spec` | Ảnh | TODO |
| UC-D02 | `/cameras` ROI editor | `PUT /camera-seat-regions` | camera_seat_regions | CamerasService · `cameras.e2e-spec`, `test_roi.py` | Ảnh | TODO |
| UC-D03 | — | — | — | vision.frames · `test_frames.py` | Ảnh | TODO |
| UC-D04 | — | — | — | vision.detector, roi · `test_detector.py`, `test_roi.py` | Ảnh | TODO |
| UC-D05 | — | — | — | vision.tracker · `test_tracker.py` | Ảnh | TODO |
| UC-D06 | — | `POST /internal/seat-observations` | seat_observations, seat_current_states | vision.publisher · `test_publisher.py`, `seat-observations.e2e-spec` | Ảnh | TODO |
| UC-D07 | `/floor` badge ghế | `GET /floor-plan`, `GET /seat-states` | seat_current_states | `StationCard.test` | Ảnh | TODO |
| UC-D08 | `/floor` gợi ý | — | system_events, security_alerts | SeatMonitorService · `seat-monitor.e2e-spec` (TC-09..11) | Ảnh | TODO |
| UC-E01 | — | `GET /events` (service) | — | analytics.ingest · `test_ingest.py` | Dữ liệu | TODO |
| UC-E02 | — | — | — | analytics.quality · `test_quality.py` | Dữ liệu | TODO |
| UC-E03 | `/analytics` | `GET /analytics/overview` | system_events | AnalyticsService · `analytics.e2e-spec` | Dữ liệu | TODO |
| UC-E04 | `/security` | `POST /internal/anomalies` | anomaly_results | rules.failed_login · `test_rules.py`, `detect-rules.test.js` | Dữ liệu | TODO |
| UC-E05 | `/security` | `POST /internal/anomalies` | anomaly_results | rules.access_denied · `test_rules.py` | Dữ liệu | TODO |
| UC-E06 | `/security` | `POST /internal/anomalies` | anomaly_results | rules.off_hours · `test_rules.py` | Dữ liệu | TODO |
| UC-E07 | `/security` | `POST /internal/anomalies` | anomaly_results | rules.seat_mismatch · `test_rules.py` | Dữ liệu | TODO |
| UC-E08 | `/security` | `GET/PATCH /security-alerts` | security_alerts, alert_status_history | AlertsService · `alerts.e2e-spec` (TC-08, TC-15) | Dữ liệu | TODO |
| UC-F01 | — | `GET /events` | — | `collect-logs.test.js` (TC-12) | Script | TODO |
| UC-F02 | — | — | — | `process-logs.test.js` | Script | TODO |
| UC-F03 | — | `POST /internal/seat-observations` | — | `sync-seats.test.js` | Script | TODO |
| UC-F04 | `/automation` | `POST /automation/runs` | script_runs | `scheduler.test.js` | Script | TODO |
| UC-F05 | — | `POST /internal/anomalies` | — | `detect-rules.test.js` | Script | TODO |
| UC-F06 | — | — | — | `cli.test.js` | Script | TODO |
