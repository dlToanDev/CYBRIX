# Học phần 2 — Xử lý ảnh

**Đề tài:** Hệ thống tự động giám sát và quản lý trạng thái ghế ngồi tại Cyber Game bằng xử lý ảnh.
**Trọng tâm:** camera/video, ROI ghế, phát hiện người (YOLO), lọc nhiễu theo thời gian, trạng thái `OCCUPIED/EMPTY/UNKNOWN`, đánh giá.
**Sản phẩm bảo vệ:** demo video + pipeline Python/OpenCV/YOLO + metric đo thật.

Triển khai Phase 3.4–3.8: [README service](../../../services/image-processing/README.md),
[phương pháp và kết quả synthetic đã đo](evaluation.md), [JUnit test evidence](reports/pytest.xml).
Kiểm chứng hiện tại: **53 passed, 1 skipped**. Real-model evaluation còn mở vì chưa có
video thật được phép sử dụng/gán nhãn, ultralytics và weights. Không coi metric synthetic
là độ chính xác mô hình thật.

## Mã nguồn thuộc môn
- `services/image-processing/cyberguard_vision/` (config, frames, detector, roi, tracker, publisher, simulate, run, evaluate, roi_tool)
- `services/image-processing/tests/`, `configs/`, nhãn ở `datasets/samples/labels/` (video không commit)

## Use case phụ trách
- **P0:** UC-D01→D08 (D01, D02, D07 có phần Web; D08 phần so khớp nằm ở API)
- **P1:** UC-D09, D10, D11 · **P2:** UC-D12, D13

## Phase / task liên quan
| Phase | Task |
|---|---|
| [Phase 0](../../phases/phase-0-analysis/README.md) | 0.3 `sequence-seat-event`, `usecase-image` |
| [Phase 3](../../phases/phase-3-image-processing/README.md) | 3.1 → 3.9 (toàn bộ) |
| [Phase 6](../../phases/phase-6-integration-defense/README.md) | 6.1 bước 3–4 demo, 6.3 báo cáo |

## Bằng chứng cần thu (`evidence/`)
- [ ] Ảnh khung hình có ROI polygon + bounding box (không nhận diện mặt)
- [ ] Bảng so sánh **baseline (không smoothing) vs smoothing**: confusion matrix, Precision/Recall/F1 cho OCCUPIED/EMPTY, tỷ lệ UNKNOWN
- [ ] FPS + latency đo trên máy dev (ghi cấu hình CPU/GPU)
- [ ] Clip các tình huống khó: người đi ngang, đứng sau ghế, ghế kề nhau, che một phần, mất video/khung đen
- [ ] Ảnh Floor hiển thị "Ghế: Chưa rõ" khi mất camera (TC-10) và cảnh báo mismatch (TC-09)
- [ ] Ghi chú quyền riêng tư + nguồn/đồng ý của video

## Không trùng với môn khác
Không trình bày logic tính phí/phiên chơi; Vision **chỉ quan sát ghế**, không sửa phiên. Phần phát hiện lệch ghế–phiên ở API chỉ nêu như "nơi tiêu thụ kết quả".
