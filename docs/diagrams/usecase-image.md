# Use case — Xử lý ảnh

```mermaid
flowchart LR
  Admin((Admin))
  Staff((Staff))
  Vision((Camera AI))
  subgraph Image[Học phần Xử lý ảnh]
    D01([UC-D01 Khai báo camera/video])
    D02([UC-D02 Gán ROI ghế])
    D07([UC-D07 Xem trạng thái ghế trên sơ đồ])
    D06([UC-D06 Gửi quan sát ghế])
    D11([UC-D11 Đánh giá mô hình])
  end
  D06 -. include .-> D03([UC-D03 Tiếp nhận khung hình])
  D06 -. include .-> D04([UC-D04 Phát hiện người])
  D06 -. include .-> D05([UC-D05 Suy ra trạng thái ghế])
  D05 -. extend .-> D09([UC-D09 Lọc nhiễu])
  D05 -. extend .-> D10([UC-D10 Mất camera → UNKNOWN])
  Admin --- D01 & D02 & D11
  Staff --- D07
  Admin --- D07
  Vision --- D06
```

Bước nội bộ D08 (so khớp ghế–phiên ở Backend) mô tả ở `sequence-seat-event.md`.
