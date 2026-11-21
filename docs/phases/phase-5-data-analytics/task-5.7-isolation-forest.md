# Task 5.7 — Isolation Forest (UC-E13)

**Phase:** [PHASE 5 — Data Analytics & Security Dashboard (học phần Phân tích dữ liệu)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 5.4

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

Chỉ làm khi Task 5.4 xong. `cyberguard_analytics/ml.py`: `fit_isolation_forest(features_df, contamination='auto', random_state=42)`; so sánh với rule baseline trên cùng nhãn trong notebook 03; kết luận trung thực (nếu kém rule thì nói kém). Test: chạy được, kết quả xác định với seed.

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
