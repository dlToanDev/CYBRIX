# Task 3.9 — Web Camera & hiển thị ghế (UC-D01, D02, D07)

**Phase:** [PHASE 3 — Image Processing MVP (học phần Xử lý ảnh)](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 3.1, 3.3

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `apps/web/src/pages/cameras/{CamerasPage,RoiEditor}.tsx`, cập nhật `StationCard`, `FloorPage` (seat badge + gợi ý mismatch); `cyberguard_vision/roi_tool.py` (OpenCV click-to-draw → in JSON polygon chuẩn hóa); Test `*.test.tsx`, `e2e/vision.spec.ts`

- [ ] **Step 1: Failing tests**
```tsx
it('RoiEditor: thêm 2 điểm → nút Lưu disabled; 4 điểm → PUT polygon chuẩn hóa', ...)
it('CamerasPage hiển thị health STALE bằng text "Mất tín hiệu" + icon', ...)
it('StationCard có seat UNKNOWN → "Ghế: Chưa rõ", không hiển thị là trống', ...)
it('StationCard có SEAT_EMPTY_WITH_SESSION → dòng "Gợi ý kiểm tra: ghế trống nhưng có phiên" và KHÔNG có nút tự đóng phiên', ...)
// e2e/vision.spec.ts: chạy simulate → sync bằng publisher → Floor hiển thị S-08 Có người (badge DEMO) trong ≤ 5s
```
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Verify gate Phase 3** — TC-09→TC-11 xanh; demo video sinh events + 1 alert mismatch; `evaluation.md` có số đo thật. Ghi `docs/phases/phase-3-image-processing/reports/phase-3.md`.
- [ ] **Step 6: Commit** `feat(web): cameras, ROI editor, seat observation display`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [x] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [x] Validation + auth/permission (nếu liên quan)
- [x] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [x] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [x] UI (nếu có): loading / empty / error / success
- [x] Không secret trong code/log
- [x] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
