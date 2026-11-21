# Sequence — Video → AI → API → Worker → Analytics → Alert

```mermaid
sequenceDiagram
  autonumber
  participant Cam as Video/Camera
  participant V as Python Vision
  participant API
  participant DB as PostgreSQL
  participant Mon as SeatMonitor (job 15s)
  participant W as Node scripts
  participant A as Python Analytics
  actor Admin
  Cam->>V: frame
  V->>V: detect người (YOLO) → ROI → smoothing
  V->>API: POST /internal/seat-observations (Bearer seat:observe)<br/>{event_id, seat S-09, OCCUPIED, 0.91}
  API->>DB: dedup event_id, kiểm tra ROI cam↔ghế, thời gian
  API->>DB: INSERT seat_observations, UPSERT seat_current_states
  API->>DB: INSERT system_events(SEAT_OCCUPANCY_CHANGED)
  API-)Admin: SSE seat.updated
  loop mỗi 15 s
    Mon->>DB: ghế OCCUPIED ≥ 180 s và máy không có phiên?
    Mon->>DB: INSERT SEAT_OCCUPIED_NO_SESSION + security_alerts(OPERATIONAL, alert_key dedup)
    Mon->>DB: camera im lặng > 30 s → ghế UNKNOWN + CAMERA_DISCONNECTED
  end
  W->>API: GET /events?cursor (Bearer events:read)
  W->>W: process-logs → dataset chuẩn hóa
  W->>A: datasets/*.jsonl
  A->>A: rules + đánh giá
  A->>API: POST /internal/anomalies (Bearer anomaly:write)
  API->>DB: anomaly_results + security_alerts
  API-)Admin: SSE alert.created
```
