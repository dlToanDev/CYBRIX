# Task 5.1 — Synthetic dataset có nhãn

**Phase:** [PHASE 5 — Data Analytics & Security Dashboard (học phần Phân tích dữ liệu)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 0.4

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `services/data-analytics/pyproject.toml` (pandas, numpy, matplotlib, jsonschema, requests, jupyter, pytest; scikit-learn optional extra `ml`), `cyberguard_analytics/synthetic.py`; Test `tests/test_synthetic.py`

**Interfaces — Produces:**
- `generate(seed: int = 42, days: int = 7, start: str = '2026-11-15', n_target: int = 1000) -> (events: DataFrame, labels: DataFrame)` → ghi `datasets/synthetic/events.jsonl` (đúng `NormalizedEvent`, `source='SIMULATED'`) và `labels.csv` (`event_id, label ∈ normal|anomaly, scenario_id, scenario_type`).
- Kịch bản bất thường (≥ 5 nhóm, spec Phase 5 gate): `brute_force_login`, `access_denied_burst`, `off_hours_price_change`, `off_hours_role_change`, `seat_occupied_no_session`, `refund_repeat`; cùng các trường hợp **gần ngưỡng nhưng bình thường** (4 lần fail/5 phút; 5 lần trong 7 phút) để đo false positive.
- CLI `python -m cyberguard_analytics.cli synth --seed 42`.

- [ ] **Step 1: Failing tests** — cùng seed → cùng file (hash); 200 ≤ len ≤ 1000; mọi `occurred_at` kết thúc `Z`; mỗi scenario_type xuất hiện ≥ 3 lần; validate schema 100%.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(analytics): labeled synthetic dataset generator`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
