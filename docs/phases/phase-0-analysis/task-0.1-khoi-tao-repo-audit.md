# Task 0.1 — Khởi tạo repo & audit

**Phase:** [PHASE 0 — Phân tích, kiến trúc, quản trị phạm vi](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** —

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:**
- Create: `.gitignore` (node_modules, dist, .env, .env.*, !.env.example, `datasets/samples/`, `datasets/raw/`, `tmp/`, `*.pt`, `__pycache__`, `.venv`, `coverage/`, `playwright-report/`)
- Create: `.editorconfig`, `.nvmrc` (`22`), `README.md` (skeleton: mục tiêu, cấu trúc, "Chạy dev" để trống tới Task 1.8)
- Create: `docs/00-overview/repo-audit.md`
- Move: 2 file spec vào `docs/00-overview/` **và giữ bản gốc ở root** (prompt yêu cầu file ở root)

- [ ] **Step 1:** `git init && git checkout -b main`
- [ ] **Step 2:** Viết `repo-audit.md`: hiện trạng (chỉ 2 file spec, không code, không git), công cụ cần (`node -v`, `npm -v`, `docker --version`, `python3 --version` — ghi **kết quả thật**), rủi ro (GPU không có → YOLOv8n CPU; video demo chưa có → chế độ SIMULATED), phụ thuộc thiếu.
- [ ] **Step 3: Verify** `git status` liệt kê đúng các file mới, không có `.env`.
- [ ] **Step 4: Commit** `git commit -m "chore: init repo and audit"`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
