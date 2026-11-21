# Task 0.3 — Architecture + 11 diagrams + state machines

**Phase:** [PHASE 0 — Phân tích, kiến trúc, quản trị phạm vi](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 0.2

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Create `docs/architecture.md`, `docs/diagrams/{system-context,usecase-overview,usecase-web,usecase-image,usecase-analytics,usecase-scripting,erd,sequence-session-start,sequence-session-end,sequence-seat-event,activity-alert-investigation}.md`, `docs/diagrams/state-machines.md`

- [ ] **Step 1:** `architecture.md`: C4 context + container (Mermaid), module boundaries (bảng "ai được ghi gì": API ghi phiên/tiền; Vision chỉ POST observation; Worker chỉ đọc events + POST runs/anomalies; Analytics chỉ POST anomalies), luồng dữ liệu, quyết định realtime SSE, chiến lược idempotency & concurrency (partial unique index + `SELECT … FOR UPDATE` + conditional UPDATE ví).
- [ ] **Step 2:** `erd.md`: Mermaid ERD đầy đủ bảng ở Task 1.3/2.1/3.1/4.6/5.5 với PK/FK/UNIQUE/INDEX/CHECK ghi rõ.
- [ ] **Step 3:** `state-machines.md`: `gaming_session` (ACTIVE→PAUSED→ACTIVE, ACTIVE|PAUSED→ENDED, ACTIVE→CANCELLED chỉ khi `active_seconds < 60` và chưa thu tiền — Admin), `payment`, `security_alert` (OPEN→INVESTIGATING→RESOLVED|FALSE_POSITIVE; OPEN→FALSE_POSITIVE cho phép; không quay lại OPEN), `seat_occupancy` (mọi trạng thái → UNKNOWN khi stale).
- [ ] **Step 4:** 3 sequence + 1 activity theo spec §18 (mô tả transaction, rollback, dedup).
- [ ] **Step 5: Verify** mỗi file có khối ```` ```mermaid ````: `grep -L '```mermaid' docs/diagrams/*.md` → rỗng. Render thử 1 file bằng `npx -y @mermaid-js/mermaid-cli -i docs/diagrams/erd.md -o tmp/erd.svg` (nếu môi trường cho phép; ghi kết quả thật).
- [ ] **Step 6: Commit** `docs: architecture, ERD, sequences, state machines`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
