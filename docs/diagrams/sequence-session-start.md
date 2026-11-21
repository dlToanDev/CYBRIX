# Sequence — Mở phiên (UC-B07)

```mermaid
sequenceDiagram
  autonumber
  actor Staff
  participant Web
  participant API as API · SessionsService
  participant DB as PostgreSQL
  Staff->>Web: Chọn PC-08, chọn khách, xác nhận
  Web->>API: POST /gaming-sessions {stationId, customerId}<br/>cookie + X-CSRF-Token
  API->>API: SessionAuthGuard, CsrfGuard, PermissionsGuard(sessions.operate)
  API->>DB: BEGIN
  API->>DB: SELECT … FROM stations WHERE id=$1 FOR UPDATE
  alt maintenance_status = MAINTENANCE
    API-->>Web: 409 STATION_IN_MAINTENANCE
  end
  API->>DB: SELECT pricing_rules hiệu lực tại now() cho zone
  alt không có giá
    API-->>Web: 422 PRICING_NOT_FOUND
  end
  API->>DB: INSERT gaming_sessions(status=ACTIVE, price_snapshot_vnd)
  alt vi phạm uq_open_session_per_station
    DB-->>API: unique violation
    API->>DB: ROLLBACK
    API-->>Web: 409 STATION_BUSY
  end
  API->>DB: INSERT system_events(SESSION_STARTED), audit_logs
  API->>DB: COMMIT
  API-)Web: SSE station.updated
  API-->>Web: 201 {id, status: ACTIVE, priceSnapshotVnd}
```
