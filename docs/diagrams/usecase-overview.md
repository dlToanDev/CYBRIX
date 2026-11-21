# Use case tổng quan (chỉ mục tiêu của actor)

```mermaid
flowchart LR
  Admin((Admin))
  Staff((Staff))
  Customer((Customer))
  Vision((Camera AI))
  Worker((Worker))
  Analytics((Analytics))
  subgraph CyberGuard
    U1([Đăng nhập / đổi mật khẩu])
    U2([Quản lý nhân viên & phân quyền])
    U3([Cấu hình phòng máy & bảng giá])
    U4([Vận hành phiên chơi])
    U5([Quản lý khách & nạp tiền])
    U6([Cấu hình camera & ROI])
    U7([Giám sát trạng thái ghế])
    U8([Điều tra cảnh báo])
    U9([Xem dashboard phân tích])
    U10([Xem dữ liệu cá nhân])
    U11([Gửi quan sát ghế])
    U12([Thu thập & đồng bộ dữ liệu])
    U13([Gửi kết quả phân tích])
  end
  Admin --- U1 & U2 & U3 & U6 & U8 & U9
  Staff --- U1 & U4 & U5 & U7
  Customer --- U1 & U10
  Vision --- U11
  Worker --- U12
  Analytics --- U13
```
