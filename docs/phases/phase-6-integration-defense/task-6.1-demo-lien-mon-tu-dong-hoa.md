# Task 6.1 — Demo liên môn tự động hóa

**Phase:** [PHASE 6 — Integration, Report & Defense](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** Phase 2–5 xong

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `scripts/demo/reset-demo.js` (reset DB + seed + xóa tmp — **từ chối nếu `DATABASE_URL` không chứa `localhost`**), `apps/web/e2e/demo-cross-subject.spec.ts`, `docs/00-overview/demo-runbook.md`

- [x] **Step 1:** Viết Playwright spec theo đúng 8 bước spec §16 "Demo liên môn": tạo khách → nạp → mở PC-08 → simulate S-08 OCCUPIED → S-09 OCCUPIED không phiên + chờ ngưỡng (test đặt `SEAT_MISMATCH_THRESHOLD_SECONDS=10`) → chạy `logs:collect`, `logs:process`, `rules:detect --post` + analytics → Admin điều tra & đóng alert → kết thúc PC-08 → kiểm tra audit → gửi 2 request end song song chỉ 1 lần trừ tiền.
- [x] **Step 2: Verify** chạy 3 lần liên tiếp sau `reset-demo` đều xanh (chứng minh lặp lại được).
- [x] **Step 3:** `demo-runbook.md`: thứ tự terminal, lệnh, kết quả mong đợi, kế hoạch dự phòng (video ghi sẵn nếu camera lỗi — ghi rõ là bản ghi).
- [x] **Step 4: Commit** `test: cross-subject end-to-end demo`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [x] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [x] Validation + auth/permission (nếu liên quan)
- [x] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [x] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [x] UI (nếu có): loading / empty / error / success
- [x] Không secret trong code/log
- [x] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
