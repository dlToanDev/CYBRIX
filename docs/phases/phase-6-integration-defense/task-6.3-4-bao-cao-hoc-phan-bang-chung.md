# Task 6.3 — 4 báo cáo học phần + bằng chứng

**Phase:** [PHASE 6 — Integration, Report & Defense](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 6.1, 6.2

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `docs/subjects/01-web-security/`, `docs/subjects/02-image-processing/`, `docs/subjects/03-data-analytics/`, `docs/subjects/04-scripting-language/` (mỗi thư mục `report.md` + `evidence/` — bản nguồn markdown), `docs/word/<môn>/` (bản Word nộp: `CyberGuard_<Mon>_BaoCao.docx`, dựng theo `outline.md` cùng thư mục), `docs/00-overview/known-limitations.md`

| Học phần | Bằng chứng riêng (không trùng nhau) |
|---|---|
| Web an toàn | ERD, use case/sequence B07/B08/C03, ma trận RBAC, threat model, bảng SEC/TC kết quả, ảnh UI Floor/Sessions/Users, giải thích idempotency + concurrency (partial index, FOR UPDATE, ledger conditional update) |
| Xử lý ảnh | Pipeline, ROI & tiêu chí foot-point, so sánh baseline/smoothing, confusion matrix, P/R/F1, unknown rate, FPS, tình huống khó, quyền riêng tư, video demo |
| Phân tích dữ liệu | Schema log, quality report, EDA charts, rule definitions (rules.json), P/R/F1 từng rule, phân tích FP, dashboard, case study 1 alert từ log → kết luận "cần kiểm tra", giới hạn synthetic |
| Ngôn ngữ kịch bản | Thiết kế CLI, kỹ thuật JS (streams, async iterators, fetch+AbortSignal, child_process an toàn, node-cron, lock file, atomic write), ảnh/terminal log thật, test report, retry/idempotency |

- [x] **Step 1:** Viết 4 báo cáo markdown trong `docs/subjects/<môn>/report.md`, mỗi báo cáo dẫn tới commit/file code cụ thể.
- [x] **Step 1b:** Xuất sang Word vào `docs/word/<môn>/` theo `outline.md`; ảnh chèn đặt ở `docs/word/<môn>/images/`.
- [x] **Step 2:** `known-limitations.md`: không có PC Agent (không đo Online/khóa máy), thanh toán chỉ demo, dataset analytics synthetic, video giới hạn góc/ánh sáng, không deploy production.
- [x] **Step 3: Verify** checklist DoD §20 cho từng task trong plan này = DONE; `traceability.md` không còn ô trống cho UC P0.
- [x] **Step 4: Commit** `docs: course reports and known limitations`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [x] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [x] Validation + auth/permission (nếu liên quan)
- [x] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [x] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [x] UI (nếu có): loading / empty / error / success
- [x] Không secret trong code/log
- [x] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
