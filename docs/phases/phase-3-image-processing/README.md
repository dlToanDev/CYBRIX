# PHASE 3 — Image Processing MVP (học phần Xử lý ảnh)

Đọc kèm [`docs/implementation-plan.md`](../../implementation-plan.md): Global Constraints, quyết định công nghệ, hợp đồng dùng chung (mục 3). Mọi task ở đây ngầm tuân theo các mục đó.

## Thứ tự làm & tiến độ

| # | Task | Phụ thuộc | Trạng thái | Ngày xong |
|---|---|---|---|---|
| 3.1 | [API camera, ROI, schema quan sát (UC-D01, D02)](task-3.1-api-camera-roi-schema-quan-sat.md) | Phase 2 xong | `DONE` | 2026-11-23 |
| 3.2 | [Nhận quan sát ghế (UC-D06 phía API, D07, D08 phần ghi)](task-3.2-nhan-quan-sat-ghe.md) | 3.1 | `DONE` | 2026-11-23 |
| 3.3 | [Seat monitor — mismatch & camera stale (UC-D08, D10 phía API)](task-3.3-seat-monitor-mismatch-camera-stale.md) | 3.2 | `DONE` | 2026-11-23 |
| 3.4 | [Python Vision — config & ROI geometry (UC-D02 tooling, D04 mapping)](task-3.4-python-vision-config-roi-geometry.md) | 0.4 (Python độc lập, làm song song 3.1) | `DONE` | 2026-11-23 |
| 3.5 | [Frame source + detector (UC-D03, D04)](task-3.5-frame-source-detector.md) | 3.4 | `DONE` | 2026-11-23 |
| 3.6 | [Seat state tracker — smoothing & UNKNOWN (UC-D05, D09, D10)](task-3.6-seat-state-tracker-smoothing-unknown.md) | 3.4 | `DONE` | 2026-11-23 |
| 3.7 | [Publisher + runner CLI + SIMULATED (UC-D06)](task-3.7-publisher-runner-cli-simulated.md) | 3.2, 3.5, 3.6 | `DONE` | 2026-11-23 |
| 3.8 | [Đánh giá mô hình (UC-D11)](task-3.8-danh-gia-mo-hinh.md) | 3.7 | `IN_PROGRESS` | |
| 3.9 | [Web Camera & hiển thị ghế (UC-D01, D02, D07)](task-3.9-web-camera-hien-thi-ghe.md) | 3.1, 3.3 | `DONE` | 2026-11-23 |

Cách làm: mở file task đầu tiên có phụ thuộc đã `DONE` → làm từng Step → chạy lệnh Verify → tick DoD → đổi `TODO` thành `DONE` ở cả file task lẫn bảng trên → commit.

## Điều kiện qua phase (gate)

- [x] Demo video tổng hợp sinh seat events + một cảnh báo mismatch (`SIMULATED`, integration và live demo đã chạy)
- [x] TC-09 → TC-11 xanh
- [ ] Đánh giá YOLO trên video thật có nhãn (P/R/F1, FPS); đã có số đo công cụ trên video tổng hợp, không thay thế metric mô hình

## Kết quả kiểm thử

Dán output thật của các lệnh test/verify vào thư mục [`reports/`](reports/) (mỗi task một file `task-<số>.md` hoặc một file tổng của phase).

## Phạm vi demo được người dùng xác nhận (2026-11-23)

Người dùng hiện chưa có camera/video phòng máy và yêu cầu cách mô phỏng. Chế độ demo đầy đủ dùng video tự sinh, FakeDetector, API thật và UI thật; tất cả event gắn `SIMULATED`. Chạy `npm run demo:vision` để sinh video offline, hoặc `npm run demo:vision -- --live` để tạo camera DEMO/ROI và gửi quan sát vào API dev. Giữ nguyên ngưỡng mismatch 180 giây; live demo công khai replay lịch sử 240 giây rồi gửi heartbeat hiện tại. Dừng demo làm camera stale sau 30 giây.

**Tiến độ: 8/9 task hoàn thành; task 3.8 đã có công cụ và benchmark mô phỏng, phần đánh giá mô hình trên video thật để sau khi có dữ liệu.** [Báo cáo](reports/phase-3.md) ghi chính xác phạm vi và kết quả.
