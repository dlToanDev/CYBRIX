# Task 3.1 — API camera, ROI, schema quan sát (UC-D01, D02)

**Phase:** [PHASE 3 — Image Processing MVP (học phần Xử lý ảnh)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** Phase 2 xong

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Migration `0003_vision`; `src/modules/cameras/*`; `src/common/util/secret-box.ts`; Test `test/cameras.e2e-spec.ts`

**Bảng:** `cameras(id, code UNIQUE e.g. 'cam-a', name, source_type ENUM VIDEO_FILE|RTSP|SIMULATED, source_ref_encrypted, status ENUM ACTIVE|DISABLED, last_seen_at NULL, health ENUM OK|STALE|UNKNOWN)`; `camera_seat_regions(id, camera_id, seat_id, polygon jsonb, UNIQUE(camera_id, seat_id))`; `seat_observations(id, event_id UNIQUE, camera_id, seat_id, occupancy, confidence numeric(4,3), observed_at, received_at, source, is_stale bool)` INDEX `(seat_id, observed_at)`; `seat_current_states(seat_id PK, occupancy, confidence, last_observed_at, occupied_since NULL, camera_id, source)`.

**Interfaces — Produces:**
- `encryptSecret(plain): string` / `decryptSecret(blob): string` — AES-256-GCM, key `CAMERA_SECRET_KEY` (32 byte base64). API **không bao giờ** trả `source_ref` thô; response có `sourceRefMasked` (`rtsp://***@host/…` hoặc tên file).
- `GET/POST /cameras`, `PATCH /cameras/:id`; `GET /camera-seat-regions?cameraId`, `PUT /camera-seat-regions {cameraId, seatId, polygon: [[x,y],…]}` — toạ độ chuẩn hóa 0..1, 3..20 điểm, không tự cắt (kiểm tra đơn giản cạnh không giao nhau). Event `CAMERA_CONFIG_CHANGED`, audit.
- `GET /seat-states` (`seats.read`).

- [ ] **Step 1: Failing tests** — Staff POST /cameras → 403; polygon 2 điểm / toạ độ 1.5 / tự cắt → 422; response không chứa chuỗi `source_ref` thô; round-trip encrypt/decrypt; key sai → lỗi.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(api): cameras and seat ROI configuration`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
