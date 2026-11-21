# Activity — Admin điều tra và phân loại cảnh báo (UC-E08)

```mermaid
flowchart TD
  S([Bắt đầu]) --> L[Mở /security, lọc OPEN theo thời gian/mức độ/loại]
  L --> D[Mở chi tiết: bằng chứng event, entity liên quan, lịch sử]
  D --> C{Category?}
  C -->|SECURITY và người dùng là Staff| X[Không có quyền đổi trạng thái — chỉ xem]
  C -->|Admin hoặc OPERATIONAL| I[Chuyển INVESTIGATING]
  I --> K[Đối chiếu log, phiên, camera, giao dịch]
  K --> Q{Kết luận}
  Q -->|Có vấn đề thật| R[RESOLVED + ghi chú ≥ 10 ký tự]
  Q -->|Báo động nhầm| F[FALSE_POSITIVE + ghi chú]
  R --> H[Ghi alert_status_history, audit, ALERT_STATUS_CHANGED]
  F --> H
  H --> E([Kết thúc])
  N[Lưu ý: cảnh báo là dấu hiệu cần kiểm tra, không phải kết luận gian lận]:::note
  classDef note fill:#fff8dc,stroke:#c90
```
