# Use case — Phân tích dữ liệu & cảnh báo

```mermaid
flowchart LR
  Admin((Admin))
  Staff((Staff))
  Analytics((Analytics Service))
  subgraph DA[Học phần Phân tích dữ liệu]
    E03([UC-E03 Xem dashboard bảo mật])
    E08([UC-E08 Điều tra & đóng cảnh báo])
    E12([UC-E12 Lọc & xuất log — P1])
    E01([UC-E01 Nhận log])
    OP([Xử lý cảnh báo vận hành ghế])
  end
  E01 -. include .-> E02([UC-E02 Chuẩn hóa, kiểm tra chất lượng])
  E01 -. include .-> R([UC-E04..E07, E09 Chạy rule])
  Admin --- E03 & E08 & E12
  Staff --- OP
  Analytics --- E01
```
