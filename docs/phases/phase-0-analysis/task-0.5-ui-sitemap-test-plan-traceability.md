# Task 0.5 — UI sitemap, test plan, traceability

**Phase:** [PHASE 0 — Phân tích, kiến trúc, quản trị phạm vi](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 0.2, 0.3, 0.4

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Create `docs/ui/sitemap.md`, `docs/ui/screens.md`, `docs/testing/test-plan.md`, `docs/traceability.md`

- [ ] **Step 1:** `sitemap.md`: các trang spec §10.1, nhóm sidebar (Vận hành: Dashboard, Sơ đồ máy, Phiên chơi, Khách hàng · Cấu hình: Máy & khu vực, Bảng giá, Camera · Giám sát: Security, Analytics, Automation · Hệ thống: Người dùng), quyền xem mỗi trang.
- [ ] **Step 2:** `screens.md` mô tả chi tiết: Dashboard, Floor, Sessions, Customers, Cameras, Analytics, Security, Automation — mỗi màn: dữ liệu (API nào), thành phần, hành động + confirm, 4 trạng thái loading/empty/error/success, keyboard/aria. Floor: card máy có **hai badge riêng** "Phiên: Đang chơi/Tạm dừng/Trống phiên" và "Ghế: Có người/Trống/Chưa rõ" + icon/text (không chỉ màu).
- [ ] **Step 3:** `test-plan.md`: TC-01→15, SEC-01→10, NFR test, đánh số test thật (tên file test dự kiến theo plan này).
- [ ] **Step 4:** `traceability.md`: bảng `UC → UI → API → DB → service/test → học phần` cho **mọi UC P0** (cột test dùng tên test trong plan). Mỗi task về sau phải cập nhật bảng này.
- [ ] **Step 5: Verify** mọi UC P0 trong `requirements.md` có dòng trong `traceability.md`: so sánh 2 danh sách `grep` (ghi lệnh + kết quả vào commit message hoặc báo cáo).
- [ ] **Step 6: Commit** `docs: UI sitemap, test plan, traceability`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
