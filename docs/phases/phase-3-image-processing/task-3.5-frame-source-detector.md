# Task 3.5 — Frame source + detector (UC-D03, D04)

**Phase:** [PHASE 3 — Image Processing MVP (học phần Xử lý ảnh)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 3.4

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `cyberguard_vision/frames.py`, `cyberguard_vision/detector.py`; Test `tests/test_frames.py`, `tests/test_detector.py`

**Interfaces — Produces:**
- `iter_frames(source: str, process_fps: float, width: int) -> Iterator[Frame]`; `Frame(index: int, ts: float /* giây từ đầu video, hoặc epoch cho RTSP */, image: np.ndarray | None, ok: bool)` — đọc lỗi → `Frame(ok=False, image=None)` thay vì ném; RTSP mất kết nối → thử reconnect với backoff 1,2,4,8 s (tối đa 30 s) trong khi vẫn yield frame lỗi để tracker biết.
- `is_unusable(image) -> bool` — `None` hoặc độ sáng trung bình < `min_frame_brightness` (khung đen).
- `class PersonDetector(Protocol): def detect(self, image) -> list[Box]`; `YoloPersonDetector(model_path='yolov8n.pt', conf=0.40, device='cpu')` dùng `ultralytics.YOLO`, `classes=[0]`; `FakeDetector(script: dict[int, list[Box]])` cho test.
- **Không** có bất kỳ mô-đun nhận diện mặt nào; không lưu frame ra đĩa trừ khi `--save-evidence` (P2, mặc định tắt).

- [ ] **Step 1: Failing tests** — tạo video tổng hợp 3 s bằng `cv2.VideoWriter` trong `tmp_path` (khung đen 1 s, khung xám 2 s), `iter_frames(…, process_fps=5)` ra ~15 frame, `is_unusable` True cho phần đen; source không tồn tại → yield `ok=False` rồi dừng, không exception; test YOLO thật gắn marker `@pytest.mark.model` (bỏ qua trên CI nếu chưa tải model).
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(vision): frame source and person detector`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
