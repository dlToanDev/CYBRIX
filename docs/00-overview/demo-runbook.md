# Hướng Dẫn Thực Hiện Kịch Bản Demo Liên Môn (Cross-Subject Demo Runbook)

Tài liệu này hướng dẫn chi tiết quy trình chạy kịch bản bảo vệ đồ án / demo liên môn 4 học phần:
1. **Lập trình Web nâng cao & An toàn ứng dụng web** (NestJS, React, PostgreSQL, RBAC, Ledger, Anti-tamper Triggers, Idempotency, Concurrency Control)
2. **Xử lý ảnh & Thị giác máy tính** (YOLOv8 + ByteTrack, ROI Mapping, Foot-point Projection, Spatial Heuristics, Multi-frame Temporal Smoothing)
3. **Phân tích dữ liệu trong An toàn thông tin** (Log Ingestion, Feature Extraction, Anomaly Detection Rules, Threshold Tuning, Precision/Recall)
4. **Ngôn ngữ kịch bản ứng dụng** (Node.js Streams, Pipeline orchestration, Atomic File System Writes, Concurrency Lock, Resilient Retries)

---

## 1. Chuẩn Bị Môi Trường

### 1.1. Yêu cầu hệ thống
- Hệ điều hành: Linux (Ubuntu 22.04+) hoặc macOS/WSL2
- Node.js: v20 LTS trở lên
- Python: 3.10+ (có virtualenv `apps/vision/.venv` và `apps/analytics/.venv`)
- Docker & Docker Compose: PostgreSQL 16 chạy tại port `55432`

### 1.2. Khởi động các dịch vụ nền
Mở 4 tab Terminal riêng biệt theo thứ tự:

```bash
# Terminal 1: Cơ sở dữ liệu PostgreSQL
docker compose up -d postgres

# Terminal 2: API Backend (NestJS)
npm -w apps/api run start:dev

# Terminal 3: Web Dashboard (Vite React)
npm -w apps/web run dev

# Terminal 4: Automation CLI & Test Shell
# Dùng để chạy script reset và các tác vụ automation
```

---

## 2. Lệnh Reset Môi Trường Demo Sạch

Trước mỗi lượt báo cáo hoặc kiểm thử, luôn chạy lệnh reset để đưa cơ sở dữ liệu về trạng thái ban đầu:

```bash
node scripts/demo/reset-demo.js
```

**Cơ chế an toàn:**
- Script tự động kiểm tra `DATABASE_URL` — **từ chối chạy nếu không chứa `localhost` hoặc `127.0.0.1`** để bảo vệ dữ liệu sản phẩm.
- Drop schema `public` và tạo mới để vượt qua các trigger chống xóa/sửa dữ liệu kế toán (`wallet_transactions`, `audit_logs`).
- Tự động chạy `prisma migrate deploy`, `seed.ts` và xóa các file tạm trong `tmp/`.

---

## 3. Quy Trình Trình Diễn 8 Bước (Spec §16)

Kịch bản được tự động hóa hoàn chỉnh trong Playwright E2E:
```bash
npm -w apps/web run test:e2e -- e2e/demo-cross-subject.spec.ts
```

Hoặc thực hiện thủ công trên giao diện và terminal theo 8 bước:

### Bước 1: Tạo Khách Hàng Mới
- **Giao diện:** Vào mục `Khách hàng` (`/customers`) → Bấm **Thêm khách hàng**.
- **Dữ liệu:**
  - Họ và tên: `Nguyễn Văn Demo`
  - Số điện thoại: `0988776655`
- **Kết quả:** Khách hàng xuất hiện trong danh sách, ví ban đầu có số dư `0 đ`.

### Bước 2: Nạp Tiền Vào Ví Khách Hàng
- **Giao diện:** Bấm nút **Nạp tiền** tại khách hàng vừa tạo.
- **Dữ liệu:**
  - Số tiền: `100.000 đ`
  - Hình thức: Tiền mặt (`CASH`)
  - Tích chọn: *Đã thu tiền mặt từ khách*
- **Kết quả:**
  - Số dư ví cập nhật lên `100.000 đ`.
  - Bảng sao kê giao dịch ghi nhận giao dịch loại `TOP_UP`.
  - Bảng `audit_logs` ghi nhận log nạp tiền với diễn giải và actor tương ứng.

### Bước 3: Mở Phiên Máy PC-08 Cho Khách Hàng
- **Giao diện:** Vào mục `Sơ đồ máy` (`/floor`) → Chọn máy **PC-08**.
- **Thao tác:** Bấm **Mở phiên**, chọn khách hàng `Nguyễn Văn Demo`.
- **Kết quả:**
  - Trạng thái máy đổi sang `Đang sử dụng` (màu xanh lá).
  - Snapshot giá giờ chơi được chốt tại thời điểm mở (ví dụ: `10.000 đ/giờ`).
  - Sự kiện `SESSION_STARTED` được ghi nhận vào `system_events`.

### Bước 4: Thị Giác Máy Tính Nhận Diện Ghế Ngồi
- **Mô phỏng camera:**
  - Khách ngồi tại ghế `S-08` (tương ứng máy `PC-08`): Camera ghi nhận `OCCUPIED`, độ tin cậy `0.92`.
  - Một đối tượng khác ngồi vào ghế `S-09` (máy `PC-09` đang tắt phiên): Camera ghi nhận `OCCUPIED`, độ tin cậy `0.88`.
- **Lệnh giả lập / Ingestion:**
  ```bash
  # Gửi quan sát qua API nội bộ
  curl -X POST http://localhost:3000/api/v1/internal/seat-observations \
    -H "Authorization: Bearer <VISION_SERVICE_TOKEN>" \
    -H "Content-Type: application/json" \
    -d '{
      "schema_version": "1.0",
      "camera_id": "CAM-01",
      "seat_id": "S-09",
      "occupancy": "OCCUPIED",
      "confidence": 0.88,
      "observed_at": "'$(date -u +"%Y-%m-%dT%H:%M:%SZ")'",
      "source": "SIMULATED"
    }'
  ```
- **Kết quả:** Trạng thái ghế trên sơ đồ hiển thị badge `SIMULATED · DEMO`.

### Bước 5: Phát Hiện Bất Thường & Kích Hoạt Cảnh Báo
- **Cơ chế:** Ghế `S-09` có người ngồi (`OCCUPIED`) nhưng máy `PC-09` không có phiên hoạt động. Sau thời gian vượt ngưỡng cấu hình (`SEAT_MISMATCH_THRESHOLD_SECONDS=10`), rule engine phát hiện vi phạm.
- **Lệnh phân tích & tổng hợp:**
  ```bash
  # 1. Thu thập log
  node scripts/cli.js logs:collect --from "5m"
  # 2. Tiền xử lý & làm sạch log
  node scripts/cli.js logs:process
  # 3. Quét rule phát hiện bất thường & đẩy lên API
  node scripts/cli.js rules:detect --post
  ```
- **Kết quả:**
  - Sự kiện bất thường `seat_session_mismatch` được ghi nhận.
  - Cảnh báo an ninh mới được tạo trong bảng `security_alerts` ở trạng thái `OPEN`.

### Bước 6: Điều Tra & Xử Lý Cảnh Báo
- **Giao diện:** Vào mục `An ninh & Cảnh báo` (`/security`).
- **Thao tác:**
  1. Mở drawer chi tiết cảnh báo vi phạm tại `PC-09`.
  2. Bấm **Bắt đầu điều tra** → Trạng thái chuyển sang `INVESTIGATING`.
  3. Bấm **Đã giải quyết**, nhập ghi chú xác minh thực tế (tối thiểu 10 ký tự):
     `"Đã kiểm tra camera thực tế: khách ngồi chờ bạn, không có gian lận."`
  4. Bấm **Xác nhận**.
- **Kết quả:** Trạng thái cảnh báo chuyển sang `RESOLVED`, có đầy đủ audit trail và ghi chú nhân viên.

### Bước 7: Kết Thúc Phiên & Quyết Toán Bằng Ví
- **Giao diện:** Vào lại `Sơ đồ máy` (`/floor`) → Bấm vào máy `PC-08`.
- **Thao tác:** Bấm **Kết thúc phiên** → Chọn phương thức thanh toán `Ví khách hàng` → Bấm **Xác nhận**.
- **Kết quả:**
  - Phiên kết thúc chính xác: tính tiền dựa trên thời lượng thực tế và đơn giá snapshot.
  - Số dư ví khách hàng bị khấu trừ tương ứng.
  - Máy `PC-08` chuyển về trạng thái `Trống` (Rảnh).
  - Bảng `Sự kiện hệ thống` tại `/security` ghi nhận chuỗi sự kiện hoàn chỉnh: `SESSION_STARTED` → `SESSION_ENDED` → `PAYMENT_CONFIRMED`.

### Bước 8: Thử Nghiệm An Ninh & Chống Trừ Tiền Kép (Concurrency Test)
- **Kiểm thử 1: Kiểm soát phân quyền & CSRF:**
  - Gửi request thay đổi bảng giá không có CSRF token hợp lệ hoặc với tài khoản Staff.
  - **Kết quả:** API trả về mã lỗi `401 Unauthorized` hoặc `403 Forbidden` (`ACCESS_DENIED`), bảng giá không bị thay đổi.
- **Kiểm thử 2: Chống trừ tiền kép khi gửi song song (TC-04 / SEC-07):**
  - Mở một phiên chơi mới.
  - Gửi đồng thời 2 HTTP request `POST /api/v1/gaming-sessions/:id/end` trong cùng 1 mili-giây.
  - **Kết quả:** Nhờ cơ chế `SELECT ... FOR UPDATE` và kiểm tra trạng thái phiên nguyên tử, cả hai request nhận kết quả nhất quán, nhưng số tiền trong ví chỉ bị trừ **đúng 1 lần duy nhất** (không bị nhân đôi).

---

## 4. Kế Hoạch Dự Phòng (Fallback Plan)

Trong trường hợp buổi bảo vệ gặp sự cố môi trường ngoài dự kiến (camera vật lý bị mất kết nối mạng, ánh sáng phòng không đủ cho YOLOv8, hoặc trễ mạng):

1. **Sử dụng Video Ghi Hình Sẵn (Pre-recorded Fallback):**
   - File video mô phỏng mẫu đặt tại: `docs/subjects/02-image-processing/evidence/demo_recording.mp4`.
   - Chạy script pipeline với cờ video giả lập:
     ```bash
     python apps/vision/pipeline.py --source docs/subjects/02-image-processing/evidence/demo_recording.mp4
     ```
   - *Lưu ý quan trọng:* Trên giao diện và báo cáo luôn hiển thị nhãn `SIMULATED · DEMO` để đảm bảo tính minh bạch học thuật.

2. **Chạy Trực Tiếp Bộ E2E Headless Test:**
   - Trình chiếu terminal chạy Playwright:
     ```bash
     npm -w apps/web run test:e2e -- e2e/demo-cross-subject.spec.ts --headed
     ```
   - Chế độ `--headed` mở trình duyệt Chromium thực tế tự động bấm qua 8 bước với tốc độ chuẩn trực quan.
