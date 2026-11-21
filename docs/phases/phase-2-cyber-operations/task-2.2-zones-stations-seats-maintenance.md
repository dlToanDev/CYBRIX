# Task 2.2 — Zones, Stations, Seats, Maintenance (UC-B01, B02, B03, B10)

**Phase:** [PHASE 2 — Cyber Operations MVP](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 2.1

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `src/modules/zones/*`, `src/modules/stations/*`; Test `test/stations.e2e-spec.ts`

**Interfaces — Produces:** `GET/POST /zones`, `PATCH /zones/:id`; `GET/POST /stations`, `GET/PATCH /stations/:id`; `PUT /stations/:id/seat {seatId|null}` (gán ghế, ghế đã gán máy khác → 409); `POST /stations/:id/maintenance {status: 'NORMAL'|'MAINTENANCE', reason}` quyền `stations.maintenance` → audit + `STATION_MAINTENANCE_CHANGED`.

- [ ] **Step 1: Failing tests** — Staff `POST /stations` → 403; Admin tạo code trùng → 409; code chứa `<script>` → 422 (regex `^[A-Z0-9-]{2,16}$`); bật MAINTENANCE khi máy có phiên ACTIVE → 409 `STATION_BUSY`; Staff bật/tắt bảo trì OK + audit; gán ghế đã có chủ → 409.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(api): zones, stations, seats, maintenance`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
