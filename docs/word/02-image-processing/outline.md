# Dàn ý báo cáo — Xử lý ảnh

**Tên đề tài:** Hệ thống tự động giám sát và quản lý trạng thái ghế ngồi tại Cyber Game bằng xử lý ảnh

- **Mở đầu:** bài toán, mục tiêu, phạm vi (chỉ phát hiện hiện diện, không nhận diện khuôn mặt)
- **Chương 1 — Cơ sở lý thuyết:** biểu diễn ảnh & video, OpenCV; phát hiện đối tượng, YOLO (kiến trúc tóm tắt, YOLOv8n); point-in-polygon, IoU; lọc nhiễu theo thời gian/hysteresis; metric Precision/Recall/F1
- **Chương 2 — Phân tích bài toán:** trạng thái `EMPTY/OCCUPIED/UNKNOWN`; tình huống khó (che khuất, đi ngang, ghế kề nhau, mất video); yêu cầu: UNKNOWN không được coi là trống
- **Chương 3 — Thiết kế pipeline:** nguồn video/RTSP → giải mã/resize/lấy mẫu FPS → detector → gán người↔ghế bằng ROI (điểm giữa cạnh dưới + IoU) → smoothing → sinh event → gửi API có retry/spool
- **Chương 4 — Dữ liệu:** nguồn video (đồng ý/license), cách gán nhãn theo đoạn, chia train/test theo video
- **Chương 5 — Thực nghiệm & đánh giá:** cấu hình máy; baseline vs smoothing (confusion matrix, P/R/F1, tỷ lệ UNKNOWN); FPS/latency; phân tích lỗi theo từng tình huống khó
- **Chương 6 — Tích hợp hệ thống:** event JSON, hiển thị trên sơ đồ phòng máy, cảnh báo "có người nhưng không có phiên" (180 s)
- **Kết luận:** kết quả đo được, hạn chế (góc camera, ánh sáng, dữ liệu ít), hướng phát triển (đa camera, fine-tune)
- **Phụ lục:** cấu hình ROI mẫu, lệnh chạy, quyền riêng tư

Ảnh cần chuẩn bị (`images/`): `pipeline.png`, `roi-overlay.png`, `detection-sample.png`, `confusion-baseline.png`, `confusion-smoothing.png`, `hard-cases-*.png`, `ui-floor-seat.png`
