# Task 5.4 — Evaluation + EDA notebooks (UC-E10, E11, đánh giá spec §13.4)

**Phase:** [PHASE 5 — Data Analytics & Security Dashboard (học phần Phân tích dữ liệu)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 5.3

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `cyberguard_analytics/evaluate.py`, `notebooks/01_eda.ipynb`, `notebooks/02_rules_evaluation.ipynb`, `docs/subjects/03-data-analytics/{report,results/*}.md`; Test `tests/test_evaluate.py`

**Interfaces — Produces:**
- `evaluate(candidates, labels) -> {per_rule: {tp, fp, fn, precision, recall, f1}, overall, false_positive_examples}` — candidate là TP nếu ≥ 1 `source_event_id` thuộc scenario anomaly cùng loại; mỗi scenario chỉ tính được phát hiện 1 lần; FN = scenario không có candidate.
- Notebook 01: lượng sự kiện theo giờ/ngày, stacked severity, histogram login fail, top tài khoản/máy (ẩn danh `user_***`), phân bố theo giờ VN. Notebook 02: confusion matrix từng rule, P/R/F1, phân tích FP, giới hạn dữ liệu synthetic.
- Chạy notebook không tương tác: `jupyter nbconvert --execute --to html` (ghi output vào `docs/subjects/03-data-analytics/results/`).

- [ ] **Step 1: Failing tests** — 3 scenario, 2 phát hiện đúng + 1 FP → precision 2/3, recall 2/3; không candidate → precision `None`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5:** Chạy pipeline thật, điền số vào report. **Step 6: Commit** `feat(analytics): evaluation and EDA notebooks`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
