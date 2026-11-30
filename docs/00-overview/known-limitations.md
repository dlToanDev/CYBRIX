# Giới Hạn Đã Biết & Phạm Vi Dự Án (Known Limitations) — CyberGuard

Tài liệu này công bố minh bạch các giới hạn kỹ thuật và giả định trong phạm vi đồ án học thuật liên môn CyberGuard, nhằm phục vụ công tác nghiệm thu và bảo vệ đồ án:

---

## 1. Không Cài Đặt PC Client Agent (No PC Agent)
- **Hiện trạng:** Hệ thống quản lý phiên chơi trên Web Dashboard và màn hình máy khách mô phỏng `/client`. Trình duyệt khách đăng nhập, gửi heartbeat và chat với quầy; trạng thái kết nối không phải tín hiệu nguồn điện thực của máy Windows.
- **Giới hạn:** Không cài phần mềm agent chạy ngầm trực tiếp dưới tầng hệ điều hành của từng máy trạm khách hàng (Windows Client Agent). Do đó, hệ thống không khóa cứng màn hình bằng phần mềm tại máy trạm, không đo lường trực tiếp mức tiêu thụ phần cứng (CPU/RAM/GPU) hay phát hiện phần mềm gian lận cài trên máy khách. Trạng thái máy được điều khiển và đồng bộ hoàn toàn qua trung tâm điều hành.

## 2. Thanh Toán Tại Quầy & QR Ngân Hàng
- **Hiện trạng:** Có ví nội bộ (`WALLET`), tiền mặt (`CASH`), chuyển khoản demo (`DEMO_TRANSFER`), và QR chuyển khoản ngân hàng (`BANK_QR`) cho nạp ví/thu tiền phiên. Admin cấu hình tài khoản nhận; QR VietQR được tạo cục bộ với số tiền và mã nội dung riêng. QR thật không mang nhãn chuyển khoản demo.
- **Giới hạn:** Chưa kết nối API ngân hàng/cổng thanh toán hoặc webhook tự động nhận giao dịch. Nhân viên phải đối chiếu tiền vào ngân hàng, nhập mã giao dịch và xác nhận; tạo/quét QR chưa cộng tiền. Mã ngân hàng chỉ được dùng một lần, nhưng hệ thống chưa xác thực mã đó với ngân hàng. Kiểm thử dùng thông tin tài khoản giả trong DB test, chưa thực hiện chuyển tiền thật trên ứng dụng ngân hàng. Chi tiết: [bank-qr.md](../api/bank-qr.md).

Menu đồ ăn/nước uống/khác và gọi món theo máy đã có, thu tiền mặt riêng tại quầy sau khi giao; dashboard cộng đơn đã thu. Chưa hỗ trợ ví/QR cho đơn món, hoàn tiền món, tồn kho định lượng hoặc in bếp. Chi tiết: [menu-orders.md](../api/menu-orders.md).

## 3. Tập Dữ Liệu Phân Tích Tổng Hợp (Synthetic Analytics Dataset)
- **Hiện trạng:** Tập dữ liệu sự kiện hệ thống (1,000 sự kiện chuẩn hóa `events.jsonl`) được sinh bằng script giả lập dựa trên các phân phối kịch bản thực tế (đăng nhập thất bại, ngoài giờ hành chính, hoàn tiền bất thường, lệch trạng thái ghế).
- **Giới hạn:** Do tính chất bảo mật và quyền riêng tư của phòng máy thương mại, dữ liệu chưa phải là log trích xuất từ môi trường sản xuất thực tế vận hành hàng năm. Các ngưỡng phát hiện bất thường (như 5 lần login sai/5 phút, 180 giây không phiên) được tinh chỉnh tối ưu trên tập dữ liệu mô phỏng chuẩn và cần tái cân chỉnh khi đưa vào phòng máy quy mô lớn.

## 4. Ràng Buộc Kỹ Thuật Xử Lý Ảnh & Camera (Camera & Vision Constraints)
- **Hiện trạng:** Module thị giác máy tính sử dụng mô hình YOLOv8 kết hợp theo dõi vùng quan tâm (ROI) ghế ngồi và thuật toán làm mịn đa khung hình (temporal smoothing).
- **Giới hạn:**
  - Mô hình phụ thuộc vào góc đặt camera cố định từ trên cao nhìn bao quát dãy máy net.
  - Điều kiện ánh sáng phòng máy thay đổi đột ngột (tắt đèn, đèn LED gaming đổi màu mạnh) hoặc vật cản lớn che khuất góc nhìn có thể dẫn đến trạng thái `UNKNOWN`.
  - Hệ thống tuân thủ nguyên tắc an toàn: `UNKNOWN` không được tự ý suy diễn là `EMPTY` để tránh kết luận sai lệch cho khách hàng.
  - Video thực nghiệm trong bộ demo sử dụng dữ liệu ghi hình giả lập có gắn nhãn `SIMULATED · DEMO`.

## 5. Môi Trường Triển Khai Học Thuật (Academic & Non-Production Scope)
- **Hiện trạng:** Dự án được cấu hình chạy trong môi trường cục bộ đa tiến trình (Docker PostgreSQL, Node.js API, Vite React Web, Python Scripts).
- **Giới hạn:** Chưa triển khai cụm phân tán đa vùng (Kubernetes/Multi-region clusters), chưa thiết lập kênh mã hóa TLS/HTTPS ở tầng ingress proxy sản xuất, và các khóa bí mật trong file `.env` được tạo cho môi trường kiểm thử và phát triển.
