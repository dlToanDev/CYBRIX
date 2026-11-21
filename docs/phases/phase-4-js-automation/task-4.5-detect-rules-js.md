# Task 4.5 — `detect-rules.js` (UC-F05)

**Phase:** [PHASE 4 — JavaScript Automation (học phần Ngôn ngữ kịch bản)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 4.3

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `src/detect-rules.js`, `src/rules/{failed-login,access-denied,off-hours-change,seat-mismatch,refund-repeat}.js`; Test `test/detect-rules.test.js`; fixture chung `packages/shared-contracts/fixtures/rules-parity/{events.jsonl,expected-candidates.json}`

**Interfaces — Produces:**
- Mỗi rule: `export function detect(events: NormalizedEvent[] /* đã sort occurred_at */, cfg) -> Candidate[]`; `Candidate = { rule_id, rule_version, group_key, window_start, window_end, source_event_ids: string[], score: number /* count/threshold */, severity, summary }`. Cửa sổ trượt theo thời gian; sau khi phát hiện một nhóm, bỏ qua cùng `group_key` trong `cooldown_seconds`.
- `detectRules({ input, rulesPath?, output, post: boolean, apiUrl }) -> { candidates, byRule }`; `--post` gửi `POST /internal/anomalies` (Task 5.5) với `Idempotency-Key = sha256(rule_id+group_key+window_start)`.
- CLI `rules:detect --input=… --output=tmp/candidates.json [--post] [--dry-run]`.

- [ ] **Step 1: Failing tests** — 5 login fail cùng user trong 4 phút → 1 candidate; 5 lần trong 6 phút → 0; 10 lần liên tục → 1 (cooldown); 3 ACCESS_DENIED/60 s → 1; PRICE_CHANGED lúc 23:30 giờ VN (16:30Z) → 1, lúc 10:00 VN → 0; **parity:** output trên fixture chung bằng đúng `expected-candidates.json` (Python dùng cùng file ở Task 5.3).
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(scripts): rule detection with shared thresholds`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
