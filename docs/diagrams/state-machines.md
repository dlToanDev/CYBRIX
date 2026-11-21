# State machines

## gaming_session.status

```mermaid
stateDiagram-v2
  [*] --> ACTIVE: UC-B07 mở phiên
  ACTIVE --> PAUSED: UC-B12 tạm dừng (P1)
  PAUSED --> ACTIVE: tiếp tục (cộng total_paused_seconds)
  ACTIVE --> ENDED: UC-B08 kết thúc + settlement
  PAUSED --> ENDED: UC-B08
  ACTIVE --> CANCELLED: Admin, active_seconds < 60, chưa thu tiền (P1)
  ENDED --> [*]
  CANCELLED --> [*]
```
Kết thúc lần 2 trên phiên `ENDED` → trả settlement cũ, không chuyển trạng thái.

## payment.status

```mermaid
stateDiagram-v2
  [*] --> CONFIRMED: WALLET đủ tiền / CASH đã xác nhận
  [*] --> PENDING: DEFERRED / ví không đủ
  PENDING --> CONFIRMED: POST /payments/:id/confirm (CASH)
  PENDING --> FAILED: hủy thu (P1)
  CONFIRMED --> REFUNDED: hoàn tiền (P1, bản ghi bù)
```

## security_alert.status

```mermaid
stateDiagram-v2
  [*] --> OPEN
  OPEN --> INVESTIGATING
  OPEN --> FALSE_POSITIVE: kèm ghi chú
  INVESTIGATING --> RESOLVED: kèm ghi chú
  INVESTIGATING --> FALSE_POSITIVE: kèm ghi chú
  RESOLVED --> [*]
  FALSE_POSITIVE --> [*]
```
Không quay lại `OPEN`. Staff chỉ chuyển trạng thái alert `OPERATIONAL`.

## seat_occupancy (trạng thái ghế từ camera)

```mermaid
stateDiagram-v2
  [*] --> UNKNOWN: chưa có quan sát
  UNKNOWN --> OCCUPIED: tỷ lệ có người ≥ 0.6 trong cửa sổ 4 s
  UNKNOWN --> EMPTY: tỷ lệ ≤ 0.2
  EMPTY --> OCCUPIED
  OCCUPIED --> EMPTY
  OCCUPIED --> UNKNOWN: mất khung hình > 5 s / camera stale > 30 s
  EMPTY --> UNKNOWN: mất khung hình / camera stale
```
`UNKNOWN` không bao giờ được hiểu là `EMPTY`. Trạng thái ghế độc lập với `gaming_session.status` và `station.maintenance_status`.

## station.maintenance_status

`NORMAL ⇄ MAINTENANCE` (Staff/Admin); chuyển sang `MAINTENANCE` khi có phiên mở → 409.
