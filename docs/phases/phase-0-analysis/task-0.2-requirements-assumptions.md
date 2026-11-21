# Task 0.2 — Requirements + Assumptions

**Phase:** [PHASE 0 — Phân tích, kiến trúc, quản trị phạm vi](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 0.1

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Create `docs/requirements.md`, `docs/assumptions.md`

- [ ] **Step 1:** `requirements.md` gồm: actor (7), ma trận quyền (copy §3 + bảng permission codes ở mục 3 plan này), **78 UC** dạng bảng `ID | Tên | Actor | P | Phase | Module`, NFR-01→10, user stories US-01→10, use case trọng tâm (B07, B08/B09, C03, D03→D08, E04–E06, E08, F01/F02/F04/F06) có tiền/hậu điều kiện.
- [ ] **Step 2:** Mục "Mâu thuẫn & cách xử lý" trong `requirements.md` — tối thiểu các mục sau (đã quyết, ghi lại):
  1. Phát hiện lệch ghế–phiên xuất hiện ở D08 (Backend), E07 (Analytics), F05 (Script) → **D08**: job realtime ở API tạo event/alert vận hành; **E07**: thống kê hồi cứu trên dataset; **F05**: rule offline sinh *candidate* rồi POST qua `anomaly:write`. Không bên nào sửa phiên.
  2. "Staff xử lý cảnh báo vận hành" vs "Staff không đóng cảnh báo bảo mật" → `security_alerts.category`.
  3. Khách vãng lai: `customer_id` NULL → chỉ được `CASH`/`DEFERRED`, không `WALLET`.
  4. Ví không đủ → **không trừ một phần**; toàn bộ số tiền `PENDING`, thu sau qua `POST /payments/:id/confirm`.
  5. UC-A01 (Customer login) P0 nhưng `/my-account` P1 → P0 có API `GET /me`, `GET /me/transactions` (để test SEC-02/TC-07), UI portal tối thiểu ở P1.
  6. UC-A08 là P1 nhưng `/security` P0 cần xem log → P0 có danh sách `system_events` lọc cơ bản; tra cứu nâng cao/xuất ở P1.
  7. Đặt máy bảo trì khi đang có phiên → 409 `STATION_BUSY`.
  8. Bảng giá chồng thời gian hiệu lực cùng zone → 409 `PRICING_OVERLAP`.
  9. SEC-09 HTTPS: local không có TLS → env `ENFORCE_HTTPS=true` + `trust proxy`; test bằng header `X-Forwarded-Proto: http` → 308 redirect (GET) / 403 (method ghi).
  10. `audit_logs` vs `system_events`: `audit_logs` cho thay đổi entity (before/after redacted); **mọi** hành động audit cũng phát một `system_event` để làm dataset analytics.
- [ ] **Step 3:** `assumptions.md`: bảng 13 quyết định công nghệ ở đầu plan + giả định seed (zone `STD` PC-01→PC-20 giá 10.000; `VIP` PC-21→PC-24 giá 15.000; 1 Admin, 2 Staff, 20 khách SIMULATED), `CAMERA_STALE_SECONDS=30`, `SESSION_IDLE_MINUTES=30`, `SESSION_ABSOLUTE_HOURS=12`, giờ hành chính rule off-hours 07:00–23:00.
- [ ] **Step 4: Verify** `grep -oE 'UC-[A-F][0-9]{2}' docs/requirements.md | sort -u | wc -l` → `78`.
- [ ] **Step 5: Commit** `docs: requirements and assumptions`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
