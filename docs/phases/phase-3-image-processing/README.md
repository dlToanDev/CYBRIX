# PHASE 3 — Image Processing MVP (học phần Xử lý ảnh)

Đọc kèm [`docs/implementation-plan.md`](../../implementation-plan.md): Global Constraints, quyết định công nghệ, hợp đồng dùng chung (mục 3). Mọi task ở đây ngầm tuân theo các mục đó.

## Thứ tự làm & tiến độ

| # | Task | Phụ thuộc | Trạng thái | Ngày xong |
|---|---|---|---|---|
| 3.1 | [API camera, ROI, schema quan sát (UC-D01, D02)](task-3.1-api-camera-roi-schema-quan-sat.md) | Phase 2 xong | `TODO` | |
| 3.2 | [Nhận quan sát ghế (UC-D06 phía API, D07, D08 phần ghi)](task-3.2-nhan-quan-sat-ghe.md) | 3.1 | `TODO` | |
| 3.3 | [Seat monitor — mismatch & camera stale (UC-D08, D10 phía API)](task-3.3-seat-monitor-mismatch-camera-stale.md) | 3.2 | `TODO` | |
| 3.4 | [Python Vision — config & ROI geometry (UC-D02 tooling, D04 mapping)](task-3.4-python-vision-config-roi-geometry.md) | 0.4 (Python độc lập, làm song song 3.1) | `TODO` | |
| 3.5 | [Frame source + detector (UC-D03, D04)](task-3.5-frame-source-detector.md) | 3.4 | `TODO` | |
| 3.6 | [Seat state tracker — smoothing & UNKNOWN (UC-D05, D09, D10)](task-3.6-seat-state-tracker-smoothing-unknown.md) | 3.4 | `TODO` | |
| 3.7 | [Publisher + runner CLI + SIMULATED (UC-D06)](task-3.7-publisher-runner-cli-simulated.md) | 3.2, 3.5, 3.6 | `TODO` | |
| 3.8 | [Đánh giá mô hình (UC-D11)](task-3.8-danh-gia-mo-hinh.md) | 3.7 | `TODO` | |
| 3.9 | [Web Camera & hiển thị ghế (UC-D01, D02, D07)](task-3.9-web-camera-hien-thi-ghe.md) | 3.1, 3.3 | `TODO` | |

Cách làm: mở file task đầu tiên có phụ thuộc đã `DONE` → làm từng Step → chạy lệnh Verify → tick DoD → đổi `TODO` thành `DONE` ở cả file task lẫn bảng trên → commit.

## Điều kiện qua phase (gate)

- [ ] Demo file video sinh seat events + một cảnh báo mismatch
- [ ] TC-09 → TC-11 xanh
- [ ] `docs/subjects/02-image-processing/evaluation.md` có số đo thật (P/R/F1, FPS)

## Kết quả kiểm thử

Dán output thật của các lệnh test/verify vào thư mục [`reports/`](reports/) (mỗi task một file `task-<số>.md` hoặc một file tổng của phase).
