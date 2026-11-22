# Task 5.3 — Features + rules (UC-E04, E05, E06, E07, E09)

**Phase:** [PHASE 5 — Data Analytics & Security Dashboard (học phần Phân tích dữ liệu)](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 5.2 (+ fixture parity của 4.5)

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `cyberguard_analytics/{features,rules}.py`; Test `tests/test_rules.py`, `tests/test_parity.py`

**Interfaces — Produces:**
- `features.build(df) -> dict[str, DataFrame]`: `login_fail_5m` (theo user/ip), `denied_rate_1m` (theo actor), `refunds_per_day`, `seat_mismatch_durations`, `actions_by_hour_local`.
- `rules.run_all(df, rules_cfg) -> list[Candidate]` — cùng định nghĩa `Candidate` Task 4.5 (dict), cùng thuật toán cửa sổ trượt + cooldown.
- `test_parity`: đọc `packages/shared-contracts/fixtures/rules-parity/events.jsonl` → so `expected-candidates.json` (bỏ qua thứ tự). JS và Python phải ra **cùng** kết quả.

- [x] **Step 1–4:** FAIL → implement → PASS (cùng bộ case như Task 4.5 + parity). **Step 5: Commit** `feat(analytics): feature engineering and rule detection`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [x] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [x] Validation + auth/permission (nếu liên quan)
- [x] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [x] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [x] UI (nếu có): loading / empty / error / success
- [x] Không secret trong code/log
- [x] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
