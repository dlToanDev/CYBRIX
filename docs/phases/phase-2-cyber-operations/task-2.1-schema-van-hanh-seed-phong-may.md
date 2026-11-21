# Task 2.1 — Schema vận hành + seed phòng máy

**Phase:** [PHASE 2 — Cyber Operations MVP](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** Phase 1 xong

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Migration `0002_operations`, cập nhật `schema.prisma`, `seed.ts`; Test `test/db-operations.e2e-spec.ts`

**Bảng:**
- `zones(id, code UNIQUE, name)`; `stations(id, zone_id FK, code UNIQUE, name, maintenance_status ENUM, position int)`; `seats(id, code UNIQUE, zone_id FK, station_id UNIQUE NULL FK)`
- `pricing_rules(id, zone_id FK, price_per_hour_vnd int CHECK > 0, starts_at, ends_at NULL, created_by, created_at)` — trigger/exclusion constraint chống chồng khoảng: `EXCLUDE USING gist (zone_id WITH =, tstzrange(starts_at, coalesce(ends_at,'infinity')) WITH &&)` (cần `btree_gist`).
- `customers(id, user_id UNIQUE NULL, display_name, phone NULL, is_simulated bool, created_at)`
- `wallet_accounts(id, customer_id UNIQUE, balance_vnd bigint CHECK >= 0, version int)`
- `wallet_transactions(id, wallet_id, type ENUM TOP_UP|SESSION_CHARGE|REFUND|ADJUSTMENT, amount_vnd bigint CHECK <> 0 (âm = trừ), balance_after_vnd bigint CHECK >= 0, reference_type, reference_id, idempotency_key UNIQUE, request_hash char(64), actor_id, payment_method NULL, created_at)` + trigger append-only.
- `gaming_sessions(id, station_id FK, customer_id NULL, status ENUM, started_at, ended_at NULL, paused_at NULL, total_paused_seconds int default 0, price_snapshot_vnd int, pricing_rule_id, active_seconds int NULL, total_amount_vnd bigint NULL, payment_status ENUM NULL, opened_by, closed_by NULL, end_idempotency_key UNIQUE NULL)`; `CREATE UNIQUE INDEX uq_open_session_per_station ON gaming_sessions(station_id) WHERE status IN ('ACTIVE','PAUSED')`.
- `payments(id, session_id NULL FK, customer_id NULL, method ENUM WALLET|CASH|DEFERRED, amount_vnd bigint CHECK > 0, status ENUM, confirmed_by NULL, confirmed_at NULL, is_simulated bool, created_at)`.
- `idempotency_records(key, scope, request_hash, response_status, response_body jsonb, created_at)` PK `(scope, key)` — dùng chung cho mọi POST có `Idempotency-Key`.

**Seed:** zone `STD` "Gaming thường" PC-01→PC-20, `VIP` PC-21→PC-24; seat `S-01`→`S-24` gán 1-1; pricing STD 10.000, VIP 15.000 từ `2026-01-01T00:00:00Z`; 20 khách `is_simulated=true` tên "Khách demo 01…", ví số dư 0; 2 tài khoản Customer portal gắn khách 01 và 02.

- [ ] **Step 1: Failing tests** — insert 2 session ACTIVE cùng station → lỗi unique; ACTIVE + ENDED cùng station → OK; `balance_vnd = -1` → CHECK lỗi; pricing chồng thời gian cùng zone → lỗi exclusion; khác zone → OK; UPDATE `wallet_transactions` → append-only.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(db): operations schema, constraints, demo seed`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
