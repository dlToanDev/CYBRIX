# Use case — Web (tài khoản, phiên, khách, giao dịch)

```mermaid
flowchart LR
  Admin((Admin))
  Staff((Staff))
  Customer((Customer))
  subgraph Web[Học phần Web an toàn]
    A01([UC-A01 Đăng nhập]) 
    A02([UC-A02 Đăng xuất])
    A03([UC-A03 Đổi mật khẩu])
    A04([UC-A04 Quản lý nhân viên])
    A05([UC-A05 Gán vai trò RBAC])
    A06([UC-A06 Khóa/mở tài khoản])
    B01([UC-B01 Quản lý khu vực])
    B02([UC-B02 Quản lý máy])
    B03([UC-B03 Gán máy-ghế])
    B04([UC-B04 Xem sơ đồ])
    B06([UC-B06 Cấu hình bảng giá])
    B07([UC-B07 Mở phiên])
    B08([UC-B08 Kết thúc phiên])
    B10([UC-B10 Đánh dấu bảo trì])
    C01([UC-C01 Quản lý khách])
    C02([UC-C02 Tìm khách])
    C03([UC-C03 Nạp tiền])
    C06([UC-C06 Xem số dư/lịch sử])
  end
  B08 -. include .-> B09([UC-B09 Tính phí])
  B08 -. include .-> C05([UC-C05 Ghi thanh toán])
  B07 -. include .-> A07([UC-A07 Audit log])
  Admin --- A04 & A05 & A06 & B01 & B02 & B03 & B06
  Staff --- B04 & B07 & B08 & B10 & C01 & C02 & C03
  Admin --- B04 & B07 & B08
  Customer --- C06
  Admin & Staff & Customer --- A01 & A02 & A03
```
