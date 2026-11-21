# UI sitemap

Giao diện tiếng Việt, layout: sidebar trái (nhóm chức năng) + top bar (giờ hiện tại theo `Asia/Ho_Chi_Minh`, tên người dùng, vai trò, đăng xuất). Mục sidebar ẩn theo quyền — **backend vẫn kiểm tra quyền ở mọi endpoint**.

| Nhóm | Trang | Route | Quyền xem | P | Phase |
|---|---|---|---|---|---|
| — | Đăng nhập | `/login` | Public | P0 | 1 |
| Vận hành | Dashboard | `/dashboard` | `stations.read` | P0 | 2 |
| Vận hành | Sơ đồ máy | `/floor` | `stations.read` | P0 | 2 |
| Vận hành | Phiên chơi | `/sessions` | `sessions.read` | P0 | 2 |
| Vận hành | Khách hàng | `/customers` | `customers.read` | P0 | 2 |
| Vận hành | Giao dịch | `/transactions` | `transactions.read.any` | P1 | Backlog |
| Vận hành | Dịch vụ / Đơn hàng | `/products`, `/orders` | Admin / Staff | P1 | Backlog |
| Cấu hình | Máy & khu vực | `/stations` | `stations.read` (sửa: `stations.manage`) | P0 | 2 |
| Cấu hình | Bảng giá | `/pricing` | `pricing.read` (sửa: `pricing.manage`) | P0 | 2 |
| Cấu hình | Camera | `/cameras` | `cameras.manage` | P0 | 3 |
| Giám sát | Security | `/security` | `events.read` hoặc `alerts.operational.manage` | P0 | 5 (log cơ bản Phase 1) |
| Giám sát | Analytics | `/analytics` | `analytics.read` | P0 | 5 |
| Giám sát | Automation | `/automation` | `automation.read` | P1 | 5 |
| Hệ thống | Người dùng | `/users` | `users.read` | P0 | 1 |
| Hệ thống | Cài đặt | `/settings` | Admin | P1 | Backlog |
| Cá nhân | Tài khoản của tôi | `/my-account` | `self.read` | P1 | Backlog |
| Cá nhân | Đổi mật khẩu | `/change-password` | Đã đăng nhập | P0 | 1 |

Điều hướng mặc định sau đăng nhập: Admin/Staff → `/dashboard`; Customer → `/my-account` (P0: trang tối giản hiển thị số dư + lịch sử từ `/me/*`).
