# Task 3.6 — Seat state tracker — smoothing & UNKNOWN (UC-D05, D09, D10)

**Phase:** [PHASE 3 — Image Processing MVP (học phần Xử lý ảnh)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 3.4

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `cyberguard_vision/tracker.py`; Test `tests/test_tracker.py`

**Interfaces — Produces:**
- `SeatStateTracker(seat_ids: list[str], th: Thresholds, smoothing: bool = True)`; `update(ts: float, detections: dict[str, float] | None) -> list[StateChange]` (`None` = frame không dùng được); `StateChange(seat_id, occupancy: Literal['EMPTY','OCCUPIED','UNKNOWN'], confidence: float, ts: float)`.
- Thuật toán (hysteresis theo cửa sổ thời gian): mỗi ghế giữ hàng đợi `(ts, present: bool, conf)` trong `window_seconds`; `ratio = present_count / n`; trạng thái hiện tại EMPTY/UNKNOWN và `ratio ≥ occupied_ratio_on` → OCCUPIED (confidence = mean conf các frame present); OCCUPIED/UNKNOWN và `ratio ≤ occupied_ratio_off` → EMPTY (confidence = 1 − ratio); ở giữa → giữ nguyên. Không có frame dùng được trong `unknown_after_seconds` → UNKNOWN (confidence 0) và xóa hàng đợi. Trạng thái khởi tạo UNKNOWN. `smoothing=False` → mỗi frame quyết định ngay (baseline cho đánh giá).
- Chỉ phát `StateChange` khi trạng thái **đổi**.

- [ ] **Step 1: Failing tests**
```python
def test_flicker_does_not_flip(): # present xen kẽ T,F,T,F… 5fps trong 4s từ trạng thái EMPTY → không có change sang OCCUPIED
def test_sustained_presence_becomes_occupied(): # 4s liên tục present → đúng 1 change OCCUPIED
def test_missing_frames_become_unknown_not_empty(): # OCCUPIED rồi detections=None trong 5.2s → change UNKNOWN; không bao giờ EMPTY
def test_recovers_from_unknown(): # sau UNKNOWN, 4s empty → EMPTY
def test_baseline_without_smoothing_flips_each_frame(): # smoothing=False, chuỗi xen kẽ → nhiều change
```
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(vision): temporal smoothing and unknown handling`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
