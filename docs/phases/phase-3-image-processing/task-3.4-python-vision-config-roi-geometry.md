# Task 3.4 — Python Vision — config & ROI geometry (UC-D02 tooling, D04 mapping)

**Phase:** [PHASE 3 — Image Processing MVP (học phần Xử lý ảnh)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 0.4 (Python độc lập, làm song song 3.1)

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `services/image-processing/pyproject.toml` (deps: `opencv-python-headless`, `ultralytics`, `numpy`, `pyyaml`, `requests`, `pytest`), `configs/cam-a.example.yaml`, `cyberguard_vision/config.py`, `cyberguard_vision/roi.py`; Test `tests/test_config.py`, `tests/test_roi.py`

**Interfaces — Produces:**
- `CameraConfig(camera_id: str, source: str, process_fps: float = 5, frame_width: int = 960, seats: list[SeatRoi], thresholds: Thresholds)`; `SeatRoi(seat_id: str, polygon: list[tuple[float,float]])` (chuẩn hóa 0..1); `Thresholds(person_conf=0.40, occupied_ratio_on=0.6, occupied_ratio_off=0.2, window_seconds=4.0, unknown_after_seconds=5.0, min_frame_brightness=12.0)`; `load_config(path) -> CameraConfig` (lỗi rõ nếu polygon < 3 điểm / toạ độ ngoài [0,1]).
- `Box(x1,y1,x2,y2,conf)` (pixel); `assign_people_to_seats(boxes: list[Box], rois: list[SeatRoi], frame_w: int, frame_h: int) -> dict[str, float]` → `{seat_id: max_conf}` cho ghế có người. Tiêu chí: điểm **giữa cạnh dưới** box (xấp xỉ vị trí ngồi/hông với camera chéo từ trên) nằm trong polygon (`cv2.pointPolygonTest ≥ 0`); nếu điểm rơi vào ≥ 2 polygon → chọn polygon có IoU box∩polygon lớn nhất. Mỗi box gán tối đa 1 ghế.

- [ ] **Step 1: Failing tests** — box có foot point trong ROI S-08 → `{'S-08': conf}`; người đứng ở lối đi (foot ngoài mọi ROI) → `{}`; 2 ROI kề nhau, box chồng cả hai → ghế có overlap lớn hơn; config polygon 2 điểm → `ValueError`.
- [ ] **Step 2–4:** `pytest services/image-processing -q` FAIL → implement → PASS. **Step 5: Commit** `feat(vision): config loader and ROI assignment`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
