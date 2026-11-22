# Báo cáo Phase 3 — Image Processing

**Ngày:** 2026-11-23. **Trạng thái:** demo mô phỏng hoàn thành; 8/9 task DONE. Task 3.8 còn phần đánh giá YOLO trên video thật.

Người dùng xác nhận chưa có camera/video phòng máy và yêu cầu cách mô phỏng. Đã bổ sung `npm run demo:vision`: sinh video có ghế/người bằng OpenCV, chạy FakeDetector qua pipeline thật và gắn `SIMULATED`. Chế độ offline không cần `.env`, token hay weights. Chế độ `--live` tạo camera DEMO/ROI, gửi quan sát vào API thật và giữ heartbeat. Không tạo/kết thúc phiên hoặc giao dịch tiền.

## Mã nguồn bàn giao

- Migration `0003_vision`, `0004_alerts`, `0005_script_runs` đã áp dụng vào DB dev bằng migrate deploy, không reset.
- API camera/ROI; AES-256-GCM cho nguồn camera, response/audit chỉ có nguồn đã che; normalized polygon đơn 3–20 điểm.
- Quan sát theo code camera/ghế, batch tối đa 100, kiểm tra timestamp, dedup, lịch sử stale, khóa camera/ghế khi cập nhật; liveness nhận tin tách khỏi thứ tự trạng thái ghế.
- Monitor giữ ngưỡng mismatch 180s và camera stale 30s, xử lý stale trước; UNKNOWN không được coi là EMPTY; không sửa phiên hay tiền.
- Python config, ROI/IoU, frame source, person-only YOLO adapter, FakeDetector, smoothing/hysteresis, UNKNOWN, heartbeat, retry/spool, evaluator và ROI tool.
- Web camera CRUD, ảnh mẫu ROI cục bộ, xuất config JSON để Python dùng trực tiếp, khởi động lại runner khi thay ROI; Floor hiển thị riêng ghế/phiên, badge DEMO và gợi ý kiểm tra.

## Kiểm thử đã chạy

| Kiểm tra | Kết quả |
|---|---|
| API unit | 32/32 passed |
| API e2e toàn bộ Phase 1–4 | 193/193 passed, 24 suites, Postgres thật/schema tạm |
| Python | 69 passed, 1 skipped (chưa có real-model weights/dataset); JUnit trong tài liệu môn |
| Web unit | 47/47 passed |
| Playwright | 8/8 passed; tải ROI từ Web → Python `load_config`/gán box → publisher/API → Floor có badge DEMO |
| Video integration | Video MJPG tổng hợp 6s → Python runner → API → 1 mismatch; chạy lại toàn bộ observation là duplicate (đã nằm trong 193 API tests) |
| Offline launcher | 1/1 passed trong checkout tạm không có `.env` hoặc credentials |
| OpenAPI | Redocly valid, 0 errors; warnings về server localhost/response tài liệu chưa đủ 4xx |

Output gate API:

```text
Test Suites: 24 passed, 24 total
Tests:       193 passed, 193 total
```

Python sau sửa review:

```text
69 passed, 1 skipped in 16.11s
```

## Demo đã thực thi với API dev thật

```bash
npm run demo:vision
npm run demo:vision -- --live --api=http://localhost:3200 --duration=3
```

Offline/live đều xử lý 200 sampled frames, 170 usable, 30 khung đen, 9 chuyển trạng thái, 14 event. Live: **14 accepted, 0 rejected/spooled**. Đã đọc DB kiểm chứng:

```json
{"camera":"cam-sim-demo","health":"OK","seats":[{"code":"S-08","occupancy":"EMPTY","source":"SIMULATED"},{"code":"S-09","occupancy":"OCCUPIED","source":"SIMULATED"}],"simulatedMismatchAlerts":1}
```

Sau dừng heartbeat, monitor tự xử lý:

```json
{"camera":"cam-sim-demo","health":"STALE","seats":[{"code":"S-08","occupancy":"UNKNOWN","source":"SIMULATED"},{"code":"S-09","occupancy":"UNKNOWN","source":"SIMULATED"}],"disconnectedEvents":1}
```

Demo live dùng replay lịch sử 240 giây (được ghi rõ trong output), sau đó heartbeat giờ hiện tại; không thay ngưỡng 180 giây để làm giả kết quả. API test giữ quy tắc 179/180 giây, EMPTY + phiên ACTIVE không tự đóng và stale camera không tạo mismatch.

## Kết quả review và cách xử lý

Đã sửa và có kiểm thử hồi quy: che bí mật trong JSON/nested diagnostics/summary; heartbeat stale không gây mất tín hiệu giả; spool gộp bản sao giống nhau và giữ xung đột ID để xử lý; file giải mã dở trả lỗi/incomplete, evaluator từ chối metric ngoài phạm vi; ROI có đường xuất/nhập vào Python; đổi tên camera không xóa quan sát; demo offline không cần `.env`. Hai vòng scoped re-review đã chấp thuận các bản sửa.

## Phần để sau theo phạm vi người dùng

Chưa có video thật có nhãn/quyền sử dụng, ultralytics hoặc weights local. Các [metric synthetic](../../../subjects/02-image-processing/evaluation.md) chỉ đo công cụ với FakeDetector, không phải độ chính xác/FPS YOLO. Task 3.8 và gate real-model vẫn mở; có thể chạy demo, phát triển Phase 4 và bổ sung dữ liệu sau. GUI OpenCV/RTSP thật và VFR chưa kiểm chứng.

Spool cũ được flush lúc khởi động hoặc gọi flush rõ ràng; runner hiện không tự xả mọi backlog cũ trong khi vẫn chạy. 4xx là terminal theo contract, quan sát quá 24 giờ bị API từ chối. Ghi chú triển khai/đánh giá và hướng dẫn operator trong [README Vision](../../../../services/image-processing/README.md).
