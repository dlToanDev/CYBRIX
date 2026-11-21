# Mô tả màn hình

Quy ước chung cho mọi màn:
- **4 trạng thái:** loading (skeleton), empty (`EmptyState` có hướng dẫn), error (`ErrorState` + nút "Thử lại", hiển thị `requestId`), success (toast).
- **Thao tác nhạy cảm** (tiền, khóa tài khoản, bảo trì, đổi giá, đóng cảnh báo) qua `ConfirmDialog`.
- **Accessibility:** mọi nút có nhãn; focus ring rõ; dialog bẫy focus, `Esc` đóng; trạng thái luôn có chữ + icon, không chỉ màu; contrast ≥ 4.5:1.
- **Dữ liệu demo** gắn `DemoBadge`. Tiền hiển thị `15.000 ₫`; giờ hiển thị theo `Asia/Ho_Chi_Minh`.
- Responsive: desktop 1366 px (sidebar cố định), tablet (sidebar thu gọn).

## Đăng nhập `/login`
- Form username/password, validation phía client ("Vui lòng nhập tên đăng nhập"), lỗi server hiển thị một thông báo chung "Tên đăng nhập hoặc mật khẩu không đúng"; 429 → "Thử lại sau ít phút".

## Dashboard `/dashboard`
- **API:** `GET /dashboard/summary` (+ SSE invalidate).
- **Thành phần:** 5 thẻ KPI — Tổng máy, Đang có phiên, Bảo trì, Doanh thu hôm nay (demo), Cảnh báo mở; nhãn "Dữ liệu demo"; danh sách 5 phiên gần nhất.

## Sơ đồ máy `/floor`
- **API:** `GET /floor-plan`, SSE `station.updated`, `seat.updated`.
- **Bộ lọc:** khu vực, trạng thái phiên (Đang chơi / Tạm dừng / Trống phiên), trạng thái ghế (Có người / Trống / Chưa rõ), bảo trì.
- **Card máy** (`StationCard`): mã máy; **badge 1 "Phiên: …"** và **badge 2 "Ghế: …"** là hai phần tử riêng, mỗi badge có icon + chữ; badge "Bảo trì" khi `MAINTENANCE`; thời gian đã chơi.
- **Gợi ý kiểm tra** (không phải kết luận): ghế có người nhưng không phiên; ghế trống nhưng có phiên — không có nút tự đóng phiên.
- **Drawer chi tiết:** thông tin phiên (khách, giờ bắt đầu, giá snapshot), thông tin ghế (nguồn, độ tin cậy, lần quan sát cuối); hành động theo quyền: Mở phiên, Kết thúc phiên, Bật/tắt bảo trì.
- **Dialog mở phiên:** tìm khách hoặc "Khách vãng lai", hiển thị giá áp dụng → Xác nhận.
- **Dialog kết thúc phiên:** số liệu từ `preview-settlement` (thời lượng, giá, số tiền), chọn Ví / Tiền mặt / Trả sau; Tiền mặt cần tick "Đã nhận đủ tiền mặt"; khách vãng lai không có lựa chọn Ví; nút Xác nhận chống bấm đúp, `Idempotency-Key` sinh một lần khi mở dialog; kết quả CONFIRMED/PENDING.
- **Banner** khi SSE mất kết nối: "Mất kết nối cập nhật thời gian thực — đang thử lại".

## Phiên chơi `/sessions`
- **API:** `GET /gaming-sessions?status&stationId&page`.
- Bảng: máy, khách, bắt đầu, kết thúc, thời lượng, số tiền, trạng thái thanh toán; tab "Đang mở" / "Lịch sử"; hành động Kết thúc (dialog như trên), Xác nhận thu tiền cho PENDING.

## Khách hàng `/customers`
- **API:** `GET/POST /customers`, `PATCH /customers/:id`, `POST /wallets/:id/top-ups`.
- Ô tìm kiếm (tên/SĐT, debounce 300 ms), bảng có phân trang, số dư ví; tạo/sửa khách (drawer); **Nạp tiền** dialog: số tiền (1.000–10.000.000), phương thức Tiền mặt / Chuyển khoản demo, tick "Đã nhận tiền" bắt buộc → Xác nhận.

## Máy & khu vực `/stations`
- Bảng máy theo khu vực, tạo/sửa máy, gán ghế, bật/tắt bảo trì (có lý do). Staff chỉ thấy nút bảo trì.

## Bảng giá `/pricing`
- Lịch hiệu lực theo khu vực (giá đang áp dụng được đánh dấu); Admin thêm giá mới (giá nguyên VND, thời điểm bắt đầu); Staff chỉ xem.

## Người dùng `/users`
- Bảng tài khoản (username, vai trò, trạng thái); tạo tài khoản; đổi vai trò (confirm); khóa/mở khóa (confirm). Không cho tự khóa/tự hạ quyền.

## Camera `/cameras` (Phase 3)
- Danh sách camera (nguồn đã che, sức khỏe OK / Mất tín hiệu / Chưa rõ, lần thấy cuối); tạo camera; **ROI editor**: canvas tỉ lệ 16:9, click thêm điểm, kéo sửa, nút Lưu chỉ bật khi ≥ 3 điểm.

## Security `/security` (Phase 5; log cơ bản từ Phase 1)
- Tab **Cảnh báo:** lọc trạng thái/loại/mức độ/thời gian; drawer chi tiết: bằng chứng (danh sách event), entity liên quan, lịch sử trạng thái, nút chuyển trạng thái + ghi chú; câu cố định "Cảnh báo là dấu hiệu cần kiểm tra, không phải kết luận gian lận". Staff chỉ thao tác cảnh báo vận hành.
- Tab **Nhật ký sự kiện:** `GET /events` lọc theo loại/mức độ/nguồn/thời gian, "Tải thêm" theo cursor.

## Analytics `/analytics` (Phase 5)
- Bộ lọc từ–đến, mức độ, nguồn, khu vực, loại; 5 KPI; biểu đồ sự kiện theo giờ (stacked severity), histogram đăng nhập thất bại, top tài khoản (ẩn danh), thời gian xử lý cảnh báo; mỗi biểu đồ có "Xem dạng bảng".

## Automation `/automation` (P1, Phase 5)
- Bảng `script_runs`: script, run key, bắt đầu/kết thúc, trạng thái, số bản ghi, lỗi tóm tắt.
