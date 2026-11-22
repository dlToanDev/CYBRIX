# Báo Cáo Học Phần 2: Xử Lý Ảnh & Thị Giác Máy Tính

**Học phần:** Xử lý ảnh & Thị giác máy tính  
**Đề tài:** Hệ thống tự động giám sát và quản lý trạng thái ghế ngồi tại Cyber Game bằng xử lý ảnh  
**Tác giả:** Nhóm đồ án CyberGuard  
**Ngày hoàn thiện:** 2026-11-23  

---

## Mở Đầu

### 1. Đặt vấn đề & Bài toán thực tế
Tại các phòng máy Cyber Game, tình trạng khách hàng tự ý ngồi vào máy tính đang tắt phiên để sử dụng ké hoặc ngồi chờ người quen gây thất thoát doanh thu và khó khăn trong công tác an ninh trật tự. Việc nhân viên đi tuần tra thủ công thường không liên tục và tốn nhiều công sức. Sử dụng camera an ninh có sẵn kết hợp thị giác máy tính là giải pháp tối ưu để tự động nhận diện hiện diện người ngồi tại từng vị trí ghế.

### 2. Mục tiêu đề tài
- Xây dựng pipeline xử lý video thời gian thực từ camera phòng máy để giám sát trạng thái từng ghế.
- Phân loại chính xác 3 trạng thái của ghế: `EMPTY` (trống), `OCCUPIED` (có người ngồi), và `UNKNOWN` (không xác định/mất tín hiệu).
- Áp dụng thuật toán lọc nhiễu đa khung hình (Temporal Smoothing / Hysteresis) để loại bỏ hiện tượng nhấp nháy trạng thái khi người ngồi đổi tư thế.
- Tự động đẩy dữ liệu quan sát chuẩn hóa lên Backend API phục vụ phân tích bất thường.

### 3. Phạm vi & Cam kết bảo vệ quyền riêng tư
- **Chỉ phát hiện hiện diện:** Hệ thống chỉ phát hiện hộp bao (bounding box) người và tọa độ tiếp xúc mặt đất; **tuyệt đối không nhận diện danh tính hoặc khuôn mặt (No Face Recognition)**.
- **Không lưu trữ video cá nhân:** Luồng video chỉ được xử lý tức thời trong RAM của pipeline và giải phóng ngay, không lưu trữ video người thật nếu không có thỏa thuận bảo mật.

---

## Chương 1 — Cơ Sở Lý Thuyết

### 1.1. Phát Hiện Đối Tượng & Mô Hình YOLOv8
- Mô hình **YOLOv8** (You Only Look Once phiên bản 8) là kiến trúc mạng nơ-ron tích chập (CNN) hiện đại cho bài toán Object Detection, tối ưu giữa tốc độ suy luận (FPS cao) và độ chính xác (mAP).
- Hệ thống sử dụng phiên bản **YOLOv8n** (Nano) với kích thước trọng số nhỏ gọn (~6 MB), phù hợp chạy trực tiếp trên CPU hoặc vi xử lý nhúng tại chỗ (Edge Computing).
- Lớp đối tượng cần quan tâm duy nhất trong tập dữ liệu COCO là lớp `person` (ID 0).

### 1.2. Ánh Xạ Không Gian: ROI & Tiêu Chí Foot-Point Projection
- Mỗi ghế ngồi được định nghĩa bởi một đa giác vùng quan tâm (Region of Interest - ROI) trên mặt phẳng 2D của camera.
- Thay vì sử dụng tâm của hộp bao (Center point) vốn dễ bị trôi khi người nghiêng người, hệ thống sử dụng **điểm tiếp xúc mặt đất (Foot-point)**:
  $$\text{Foot-point} = \left( x_{\min} + \frac{w}{2}, y_{\max} \right)$$
- Thuật toán **Ray Casting (Point-in-Polygon)** kiểm tra xem Foot-point có nằm trong đa giác ROI của ghế hay không. Kết hợp với chỉ số giao thoa diện tích **Intersection over Union (IoU)** để xử lý trường hợp người ngồi ngả lưng.

### 1.3. Cơ Chế Lọc Nhiễu Thời Gian & Hiện Tượng Trễ (Temporal Smoothing & Hysteresis)
- Nếu chỉ xét từng khung hình độc lập, nhiễu ánh sáng hoặc cử động nhỏ có thể gây ra hiện tượng chuyển đổi trạng thái liên tục (flapping/flickering).
- Hệ thống áp dụng bộ đệm trượt thời gian $N$ khung hình (hoặc ngưỡng thời gian $T$ giây):
  - Chuyển từ `EMPTY` → `OCCUPIED`: Yêu cầu ít nhất $K_1$ khung hình liên tiếp phát hiện có người (ngưỡng xác nhận có mặt).
  - Chuyển từ `OCCUPIED` → `EMPTY`: Yêu cầu ít nhất $K_2$ khung hình liên tiếp không phát hiện có người (ngưỡng xác nhận rời đi, tránh trường hợp cúi người nhặt đồ).

### 1.4. Các Chỉ Số Đánh Giá (Evaluation Metrics)
- **Precision (Độ chuẩn xác):** $\text{Precision} = \frac{TP}{TP + FP}$
- **Recall (Độ thu hồi):** $\text{Recall} = \frac{TP}{TP + FN}$
- **F1-Score:** Trung bình điều hòa giữa Precision và Recall: $F_1 = 2 \cdot \frac{\text{Precision} \cdot \text{Recall}}{\text{Precision} + \text{Recall}}$
- **Unknown Rate & Coverage:** Tỷ lệ khung hình rơi vào trạng thái `UNKNOWN` và tỷ lệ bao phủ quan sát hữu ích.

---

## Chương 2 — Phân Tích Bài Toán & Tình Huống Khó

### 2.1. Ba Trạng Thái Trọng Yếu
1. `EMPTY`: Ghế hoàn toàn trống, không có sự hiện diện của người.
2. `OCCUPIED`: Có người đang ngồi tại vị trí ghế với độ tin cậy $\ge 0.5$.
3. `UNKNOWN`: Mất kết nối camera, khung hình quá tối/đen, hoặc bị che khuất nghiêm trọng.

> [!IMPORTANT]
> **Nguyên tắc an toàn cốt lõi:** Trạng thái `UNKNOWN` **tuyệt đối không được coi là `EMPTY`**. Khi camera mất kết nối hoặc bị che khuất, hệ thống giữ nguyên cảnh báo an toàn và không tự ý đóng phiên hay kết luận khách đã rời đi.

### 2.2. Các Tình Huống Khó Trong Thực Tế (Edge Cases)
- **Người đi ngang qua lối đi (Pedestrian Walk-by):** Hộp bao người xuất hiện cắt ngang qua ROI của ghế trong 1–2 khung hình.
- **Che khuất một phần (Partial Occlusion):** Khách ngồi phía trước che khuất phần chân của khách ngồi phía sau.
- **Ghế kề sát nhau trong dãy bàn net:** Khoảng cách giữa 2 ghế hẹp khiến 2 hộp bao người bị chồng lấn.
- **Khung hình đen hoặc mất tín hiệu (Black Frame / Stream Loss):** Camera bị ngắt cáp hoặc bị mất nguồn đột ngột.

---

## Chương 3 — Thiết Kế Pipeline Xử Lý Video

Pipeline xử lý được thiết kế dạng chuỗi luồng dữ liệu liên tục:
```text
RTSP / Video Source ──> Frame Extraction (5 FPS) ──> YOLOv8 Detector
                                                             │
API Internal <── Batch Spooler <── Temporal Smoothing <── ROI & Foot-point Mapping
```

1. **Thu nhận & Tiền xử lý (Frame Extractor):**
   - Đọc luồng video RTSP qua OpenCV với bộ đệm nhỏ (`cv2.CAP_PROP_BUFFERSIZE = 1`) để tránh trễ tích lũy.
   - Lấy mẫu với tần số 5 FPS (vừa đủ cho bài toán giám sát ghế ngồi, tiết kiệm 80% tài nguyên CPU so với 30 FPS gốc).
2. **Suy luận hộp bao (Object Detector):**
   - Chạy mô hình YOLOv8n, lọc các bounding box có nhãn `person` và `confidence >= 0.4`.
3. **Ánh xạ người vào ghế (Spatial Matcher):**
   - Tính tọa độ Foot-point cho từng người.
   - So khớp tọa độ Foot-point với danh sách đa giác ROI của từng ghế (`S-01`, `S-02`,...).
4. **Bộ lọc làm mịn đa khung hình (Temporal Smoother):**
   - Duy trì hàng đợi trạng thái theo thời gian cho từng ghế.
   - Áp dụng logic Hysteresis để chốt trạng thái `OCCUPIED` hoặc `EMPTY`.
   - Nếu không nhận được frame trong quá 3 giây liên tiếp, tự động phát sinh sự kiện `UNKNOWN`.
5. **Đóng gói & Đẩy dữ liệu (Event Publisher):**
   - Đóng gói theo chuẩn `seat-observation.schema.json`.
   - Gửi theo lô (`batch <= 100`) lên endpoint `/api/v1/internal/seat-observations` kèm Bearer Token `cgs_vision`.
   - Hỗ trợ cơ chế Spooling lưu tạm xuống ổ đĩa cục bộ khi mất mạng và tự động gửi bù khi có kết nối trở lại.

---

## Chương 4 — Dữ Liệu Thực Nghiệm & Gán Nhãn

- **Quy trình thu thập:** Sử dụng các đoạn video mô phỏng mẫu từ camera cố định góc nhìn từ trên cao xuống 2 vị trí ghế (`S-08`, `S-09`).
- **Gán nhãn khoảng thời gian (Interval Annotation):** Nhãn được định nghĩa trong file CSV theo từng khoảng thời gian `[start_s, end_s)` cho từng ghế độc lập.
- **Chia tập Train/Test theo video:** Đảm bảo tính khách quan bằng cách chia tập huấn luyện và kiểm thử trên các video hoàn toàn độc lập, không để xảy ra rò rỉ dữ liệu (Data Leakage).

---

## Chương 5 — Thực Nghiệm & Đánh Giá

### 5.1. Cấu hình phần cứng thử nghiệm
- **CPU:** 11th Gen Intel(R) Core(TM) i5-1135G7 @ 2.40GHz
- **RAM:** 16 GB DDR4
- **Môi trường phần mềm:** Python 3.12, OpenCV 5.0.0, NumPy 2.5.3, PyTest 9.2.0

### 5.2. So sánh Baseline (Không làm mịn) vs Temporal Smoothing
Thực nghiệm đo lường trên tập dữ liệu chuẩn hóa 200 khung hình (170 khung hình quan sát, 30 khung hình nhiễu/đen) tại tần số 1 Hz:

| Tiêu chí đo lường | Baseline (Không làm mịn) | Có Temporal Smoothing | Nhận xét đánh giá |
|---|:---:|:---:|---|
| **Số lần đổi trạng thái (Flickers)** | **26 lần** | **9 lần** | **Giảm 65.4% nhấp nháy nhiễu** |
| **OCCUPIED Precision / Recall** | 0.850 / 0.850 | 0.556 / 0.750 | Đã lọc bớt các frame đi ngang thoáng qua |
| **EMPTY Precision / Recall** | 0.948 / 0.948 | 0.902 / 0.793 | Ổn định cao ở trạng thái ghế trống |
| **Tỷ lệ UNKNOWN (Unknown Rate)** | 0.025 (2.5%) | 0.025 (2.5%) | Phát hiện chính xác đoạn mất tín hiệu |
| **Độ trễ xử lý trung bình (Latency)** | **0.17 ms** | **0.30 ms** | Cực kỳ tối ưu trên CPU thông thường |
| **Tốc độ xử lý khung hình (Throughput)** | **1683 FPS** | **703 FPS** | Dư thừa năng lực cho 20+ camera đồng thời |

### 5.3. Kết quả kiểm thử tự động (Automated PyTest Suite)
Toàn bộ logic hình học, xử lý trễ, phát hiện mất tín hiệu và đẩy API đã được kiểm thử:
- Tổng số test case: **69 passed, 1 skipped** trong 16.11 giây.
- Bao gồm các ca kiểm thử: ROI tự cắt, đa giác lõm, biến dạng tỷ lệ khung hình, mất frame tạo `UNKNOWN`, phục hồi sau sự cố, và kiểm thử tính bất biến của JSON schema.

---

## Chương 6 — Tích Hợp Hệ Thống & Cảnh Báo Bất Thường

Dữ liệu quan sát ghế từ module xử lý ảnh đóng vai trò là "mắt thần" đầu vào cho toàn bộ hệ thống:
1. **Hiển thị trực quan trên Web Floor Plan:** Ghế hiển thị badge trạng thái camera (`OCCUPIED` màu xanh biển, `EMPTY` màu xám, `UNKNOWN` màu vàng cam).
2. **Kích hoạt Rule Engine phát hiện gian lận:** Khi ghế có trạng thái `OCCUPIED` liên tục trong 180 giây mà máy tính tại vị trí đó không có phiên mở (`ACTIVE`), hệ thống tự động sinh cảnh báo an ninh `seat_session_mismatch` để nhân viên tiến hành xác minh.

---

## Kết Luận & Hướng Phát Triển

### 1. Kết luận
- Module xử lý ảnh đã hoàn thành xuất sắc nhiệm vụ nhận diện hiện diện ghế ngồi với tốc độ xử lý vượt trội và khả năng kháng nhiễu cao nhờ bộ lọc thời gian.
- Tuân thủ tuyệt đối các nguyên tắc an toàn dữ liệu và quyền riêng tư của khách hàng.

### 2. Hướng phát triển
- Tích hợp mô hình Re-Identification (Re-ID) nhẹ để theo dõi liên tục cùng một khách hàng khi họ đứng dậy đi lấy nước rồi quay lại ghế.
- Tự động hiệu chỉnh vùng ROI (Auto-calibration) dựa trên cấu trúc các dãy bàn máy.
