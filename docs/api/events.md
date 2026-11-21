# Event contract

Nguồn máy đọc được: `packages/shared-contracts/event-types.json` (danh sách + severity mặc định), `schemas/system-event.schema.json` (dạng chuẩn hóa cho dataset).

## Trường bắt buộc (spec §6.20, §13.1)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `event_id` | string, unique | API sinh `evt_<ulid>`; Vision dùng id xác định `cam-seat-ms` |
| `event_type` | enum | Xem bảng dưới |
| `occurred_at` | UTC ISO 8601 (`Z`) | |
| `actor_id`, `actor_type` | string?, `USER|SERVICE|SYSTEM` | |
| `entity_type`, `entity_id` | string? | Đối tượng bị tác động |
| `request_id` | string? | Từ header `X-Request-Id` |
| `severity` | `INFO|LOW|MEDIUM|HIGH|CRITICAL` | |
| `source` | `API|VISION|WORKER|ANALYTICS|SIMULATED` | Dữ liệu giả lập luôn `SIMULATED` |
| `metadata` | object | Đã qua `redact()`; không mật khẩu/token/cookie |

## Loại sự kiện

| Nhóm | event_type |
|---|---|
| auth | `AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILED` (metadata `{username, reason}`), `AUTH_LOGOUT`, `PASSWORD_CHANGED`, `ACCESS_DENIED` (`{method, path, required}`) |
| admin | `ROLE_CHANGED`, `USER_CREATED`, `USER_LOCKED`, `USER_UNLOCKED`, `PRICE_CHANGED`, `ZONE_CHANGED`, `STATION_CHANGED` |
| operations | `STATION_MAINTENANCE_CHANGED`, `CUSTOMER_CREATED`, `SESSION_STARTED`, `SESSION_ENDED`, `SESSION_MOVED` |
| finance | `TOP_UP_CONFIRMED` (`{amountVnd, method}`), `PAYMENT_CONFIRMED` (`{amountVnd, method}`), `REFUND_CONFIRMED` |
| vision | `CAMERA_CONFIG_CHANGED`, `SEAT_OCCUPANCY_CHANGED`, `SEAT_OCCUPIED_NO_SESSION`, `SEAT_EMPTY_WITH_SESSION`, `CAMERA_DISCONNECTED` |
| security | `ALERT_STATUS_CHANGED` |
| automation | `SERVICE_UNHEALTHY`, `SCRIPT_STARTED`, `SCRIPT_FAILED`, `SCRIPT_COMPLETED` |

## Seat observation (Vision → API)

Schema: `packages/shared-contracts/schemas/seat-observation.schema.json`. Ví dụ:
```json
{ "schema_version": "1.0", "event_id": "demo-seat-obs-0001", "camera_id": "cam-a", "seat_id": "S-08",
  "occupancy": "OCCUPIED", "confidence": 0.93, "observed_at": "2026-11-22T03:00:00Z", "source": "VIDEO_DEMO" }
```

## Anomaly candidate (Scripts/Analytics → API)

Schema: `packages/shared-contracts/schemas/anomaly-result.schema.json`. Ngưỡng rule: `packages/shared-contracts/rules.json`.

## SSE (`GET /api/v1/stream`)

| event | data |
|---|---|
| `station.updated` | `{ stationId }` |
| `seat.updated` | `{ seatId, occupancy }` |
| `alert.created` / `alert.updated` | `{ alertId, category, status }` |
