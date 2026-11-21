# Use case — Scripting (Node.js)

```mermaid
flowchart LR
  Op((Người vận hành / cron))
  Worker((Automation Worker))
  Admin((Admin))
  subgraph JS[Học phần Ngôn ngữ kịch bản]
    F06([UC-F06 Chạy CLI có tham số])
    F04([UC-F04 Lập lịch tác vụ])
    F01([UC-F01 Thu thập log])
    F02([UC-F02 Chuẩn hóa JSON/CSV])
    F03([UC-F03 Đồng bộ trạng thái ghế])
    F05([UC-F05 Kiểm tra rule])
    F07([UC-F07 Báo cáo định kỳ])
    F08([UC-F08 Sao lưu DB])
    F09([UC-F09 Health check])
    F12([UC-F12 Xem lịch sử tác vụ])
  end
  Op --- F06 & F04
  F04 -. include .-> F01 & F02 & F05 & F09 & F07
  F06 -. include .-> F03 & F08
  Worker --- F01 & F03 & F05
  Admin --- F12
```
