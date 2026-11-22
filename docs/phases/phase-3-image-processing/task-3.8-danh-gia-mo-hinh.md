# Task 3.8 — Đánh giá mô hình (UC-D11)

**Phase:** [PHASE 3 — Image Processing MVP (học phần Xử lý ảnh)](README.md) · **Trạng thái:** `IN_PROGRESS` · **Phụ thuộc:** 3.7

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `cyberguard_vision/evaluate.py`, `datasets/samples/labels/README.md` (format nhãn), `docs/subjects/02-image-processing/evaluation.md`; Test `tests/test_evaluate.py`

**Interfaces — Produces:**
- Nhãn: CSV `video,seat_id,start_s,end_s,label` (`label ∈ OCCUPIED|EMPTY`), gán theo đoạn; tách `split ∈ train|test` theo **video** (không theo frame) — ROI/threshold chỉ chỉnh trên train.
- `evaluate(pred_jsonl, labels_csv, sample_hz=1.0) -> Report` : lấy mẫu mỗi giây, so trạng thái dự đoán tại thời điểm đó; `Report(confusion: dict, per_class: {OCCUPIED: {precision, recall, f1}, EMPTY: {...}}, unknown_rate, coverage)`; UNKNOWN tính riêng (không tính vào TP/FP).
- CLI `python -m cyberguard_vision.evaluate --pred … --labels … --split test --out docs/subjects/02-image-processing/results/<run>.json` + in bảng Markdown.
- Thực nghiệm bắt buộc ghi trong `evaluation.md`: baseline (`--no-smoothing`) vs smoothing; FPS & latency đo trên máy dev (ghi CPU); các tình huống khó spec §12.2 quay ít nhất: người đi ngang, đứng sau ghế, ghế kề nhau, che một phần, khung đen/mất video, độ phân giải khác. **Chỉ điền số sau khi chạy.**

- [ ] **Step 1: Failing tests** — dự đoán trùng nhãn → P=R=F1=1; toàn UNKNOWN → unknown_rate=1, F1 không định nghĩa → trả `None` (không chia 0); ví dụ tay 10 mẫu với confusion biết trước → đúng số.
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5:** Quay/thu thập video có đồng ý, gán nhãn, chạy đánh giá, ghi kết quả thật + hạn chế vào `evaluation.md`.
- [ ] **Step 6: Commit** `feat(vision): evaluation tooling and report`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase

**Cập nhật 2026-11-23:** Công cụ/evaluator và benchmark `SIMULATED` đã có; người dùng chưa có video thật và đã chọn chạy demo mô phỏng trước. Chưa hoàn thành Step 5/thực nghiệm YOLO thật, không công bố metric detector giả thành độ chính xác mô hình. Xem [evaluation.md](../../subjects/02-image-processing/evaluation.md).
