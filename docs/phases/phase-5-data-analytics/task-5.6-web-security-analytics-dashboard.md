# Task 5.6 — Web Security & Analytics dashboard

**Phase:** [PHASE 5 — Data Analytics & Security Dashboard (học phần Phân tích dữ liệu)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 5.5

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `apps/web/src/pages/security/{SecurityPage,AlertDetailDrawer,EventLogTable}.tsx`, `apps/web/src/pages/analytics/AnalyticsPage.tsx`, `apps/web/src/pages/automation/AutomationPage.tsx`; Test `*.test.tsx`, `e2e/security.spec.ts`

**Hành vi:**
- `/security`: tab "Cảnh báo" (lọc status/category/severity/time, bảng, drawer chi tiết: evidence event list, entity link, lịch sử, nút chuyển trạng thái → modal note) + tab "Nhật ký sự kiện" (`GET /events` filter, cursor "Tải thêm"). Câu cố định trên drawer: "Cảnh báo là dấu hiệu cần kiểm tra, không phải kết luận gian lận."
- `/analytics`: bộ lọc từ–đến/severity/source/zone/event type; 5 KPI; Recharts: stacked bar events theo giờ, histogram login fail, bảng top tài khoản (masked), thời gian xử lý cảnh báo; nhãn "Bao gồm dữ liệu mô phỏng" khi `isSimulatedIncluded`. Mỗi chart có bảng dữ liệu thay thế (accessibility) qua nút "Xem dạng bảng".
- `/automation` (P1 nhưng rẻ): bảng `script_runs`.

- [ ] **Step 1: Failing tests**
```tsx
it('AlertDetailDrawer: chọn RESOLVED mà note < 10 ký tự → không submit', ...)
it('Staff mở alert SECURITY → không có nút chuyển trạng thái', ...)
it('AnalyticsPage: API trả mảng rỗng → EmptyState "Chưa có dữ liệu trong khoảng thời gian này"', ...)
it('chart có nút "Xem dạng bảng" hiển thị đúng số liệu', ...)
// e2e/security.spec.ts: seed alert → admin điều tra → resolve → audit hiển thị trong tab Nhật ký
```
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Verify gate Phase 5** — TC-08, TC-15 xanh; report có ≥ 5 nhóm bất thường với số P/R/F1 thật. Ghi `docs/phases/phase-5-data-analytics/reports/phase-5.md`.
- [ ] **Step 6: Commit** `feat(web): security alerts and analytics dashboard`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
