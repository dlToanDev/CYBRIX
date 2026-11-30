# Thông báo ưu đãi trên màn hình khách

Quản trị viên và nhân viên vào **Quản lý → Thông báo ưu đãi** (`/announcements`) để tạo hoặc sửa tiêu đề, nội dung, bật/tắt và lịch bắt đầu/kết thúc. Quyền `announcements.manage` được cấp cho ADMIN/STAFF bằng migration `0012_announcements` và catalog seed. Không cần seed lại DB đang dùng.

Lịch nhập theo **giờ Việt Nam (UTC+7)**, độc lập múi giờ trình duyệt. Bỏ trống bắt đầu để chạy ngay khi bật; bỏ trống kết thúc để chạy đến khi tắt. Giờ kết thúc phải sau giờ bắt đầu. Server quyết định lịch: bắt đầu được tính vào khoảng hiển thị, kết thúc không được tính.

Khách đã đăng nhập nhận hộp thông báo trên các trang tài khoản và `/client`. Nội dung chỉ là văn bản. Hộp không tự đóng theo bộ đếm, Escape hoặc bấm nền; khách bấm **X** để đóng. Nhiều thông báo được xem lần lượt từ cũ đến mới. Trạng thái đóng lưu trong DB theo từng khách và từng phiên bản thông báo, nên tải lại trang/đổi thiết bị không làm hiện lại lượt đã đóng. Nếu lưu trạng thái đóng thất bại, hộp giữ nguyên và cho thử lại.

Mỗi lần lưu thay đổi hoặc bật/tắt tăng phiên bản. Vì vậy lưu nội dung/lịch mới hoặc bật lại sẽ phát một lượt mới cho khách đã đóng lượt trước. Tắt hoặc hết lịch sẽ gỡ thông báo ở lần cập nhật tiếp theo. Web kiểm tra server mỗi 5 giây, cả khi tab nền; trình duyệt có thể giảm tần suất tab nền. Thông báo chỉ hiện trong website; không phủ lên game hoặc ứng dụng Windows khác.

API dùng tiền tố `/api/v1`, cookie đăng nhập và CSRF khi ghi. Tài khoản khách không có quyền tạo/sửa/bật/tắt. Service token không được truy cập. Dấu đóng lấy user từ phiên đăng nhập, không nhận userId từ body.

| Method | Path | Quyền / body |
| --- | --- | --- |
| GET | `/announcements` | `announcements.manage`; toàn bộ thông báo và lịch |
| POST | `/announcements` | `announcements.manage`; `{title, content, enabled, startsAt?, endsAt?}` |
| PUT | `/announcements/:id` | `announcements.manage`; nội dung đầy đủ như POST và `version` |
| PATCH | `/announcements/:id/enabled` | `announcements.manage`; `{enabled, version}`; giữ nguyên nội dung/lịch |
| GET | `/announcements/active` | `self.read` + CUSTOMER; chỉ thông báo đang bật, đúng lịch, chưa đóng phiên bản hiện tại |
| POST | `/announcements/:id/dismiss` | `self.read` + CUSTOMER; `{version}`; gọi lại an toàn |

`title` tối đa 120 ký tự, `content` tối đa 4000 ký tự sau trim. Ngày giờ gửi bằng ISO 8601 có múi giờ, hoặc null để không giới hạn. Xung đột `version` trả 409 để tránh ghi đè thay đổi từ trang quản lý khác. Tạo/sửa/bật/tắt được ghi audit trong cùng transaction; nội dung ưu đãi không được chép vào metadata audit.

Kiểm tra:

```sh
npm -w apps/api run test:e2e -- --runTestsByPath test/announcements.e2e-spec.ts
npm -w apps/web test -- src/pages/announcements/Announcements.test.tsx
npm -w apps/web run test:e2e -- announcements.spec.ts
```
