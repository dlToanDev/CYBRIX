# Task 2.10 — Web vận hành — Floor, Sessions, Customers, Stations, Pricing, Dashboard (UC-B04, B05, B07, B08, C01–C03, B01–B03, B06, B10)

**Phase:** [PHASE 2 — Cyber Operations MVP](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 2.2 → 2.9

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `apps/web/src/pages/{floor,sessions,customers,stations,pricing,dashboard}/*`, `src/api/hooks/{useFloorPlan,useSessions,useCustomers,…}.ts`, `src/api/useEventStream.ts`; Test `*.test.tsx`, `e2e/operations.spec.ts`

**Interfaces:**
- Consumes: API 2.2–2.9; `apiFetch` với `idempotencyKey: crypto.randomUUID()` sinh **một lần khi mở dialog** (bấm 2 lần vẫn cùng key).
- `useEventStream()` invalidates query `floor-plan`/`dashboard` khi nhận SSE; mất kết nối → banner "Mất kết nối cập nhật thời gian thực" + tự reconnect.

**Hành vi UI bắt buộc:**
- Floor: lọc zone / trạng thái phiên / trạng thái ghế; card hai badge riêng; click → drawer chi tiết (phiên, ghế, nút "Mở phiên"/"Kết thúc phiên"/"Bảo trì" theo quyền); badge `DEMO` khi `source ∈ {SIMULATED, VIDEO_DEMO}`.
- Mở phiên: dialog chọn khách (search) hoặc "Khách vãng lai", hiện giá áp dụng → confirm.
- Kết thúc phiên: dialog hiện thời lượng, giá snapshot, **số tiền ước tính do server tính** (`GET /gaming-sessions/:id/preview-settlement`, Task 2.7), chọn phương thức, checkbox "Đã nhận đủ tiền mặt" cho CASH → confirm → hiển thị kết quả (CONFIRMED/PENDING).
- Customers: bảng search/pagination, tạo khách, nạp tiền (confirm + checkbox đã nhận tiền).
- Dashboard: 5 KPI từ `/dashboard/summary`, nhãn "Dữ liệu demo".

- [ ] **Step 1: Failing tests**
```tsx
it('StationCard hiển thị "Phiên: Đang chơi" và "Ghế: Chưa rõ" là hai phần tử riêng, có text (không chỉ màu)', ...)
it('EndSessionDialog: bấm Xác nhận 2 lần nhanh → 1 request, cùng Idempotency-Key', ...)
it('EndSessionDialog: CASH chưa tick "Đã nhận đủ tiền" → nút Xác nhận disabled', ...)
it('TopUpDialog: số tiền "abc" → lỗi validation, không gọi API', ...)
it('FloorPage: API lỗi → ErrorState có nút "Thử lại" gọi refetch', ...)
// e2e/operations.spec.ts
test('Staff: tạo khách → nạp 50.000 → mở PC-08 → kết thúc WALLET → số dư hiển thị = 50.000 − phí server trả', ...)
test('Staff không thấy nút sửa bảng giá; gọi thẳng API bằng page.request → 403', ...)
```
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Verify gate Phase 2** — `npm -w apps/api run test:e2e` có TC-01→TC-07, TC-14 xanh; Playwright `operations.spec.ts` xanh; ghi output vào `docs/phases/phase-2-cyber-operations/reports/phase-2.md`.
- [ ] **Step 6: Commit** `feat(web): floor plan, sessions, customers, stations, pricing, dashboard`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
