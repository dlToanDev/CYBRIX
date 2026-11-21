# Task 1.6 — RBAC, service tokens, quản lý tài khoản (UC-A04, A05, A06)

**Phase:** [PHASE 1 — Foundation & Web Security](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 1.5

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Create `src/common/guards/{permissions.guard,service-token.guard}.ts`, `src/common/decorators/{require-permissions,require-scopes}.ts`, `src/modules/users/*`, `src/modules/rbac/*`; Test `test/rbac.e2e-spec.ts`, `test/users.e2e-spec.ts`

**Interfaces — Produces:**
- `@RequirePermissions(...codes: string[])` (AND), `@RequireScopes(...scopes)`; route có thể khai báo cả hai = chấp nhận **một trong hai** loại actor. Guard toàn cục: mặc định yêu cầu đăng nhập, `@Public()` để bỏ.
- Từ chối → 403 + event `ACCESS_DENIED {method, path, required}`; thiếu xác thực → 401.
- `GET/POST /users`, `PATCH /users/:id` (Admin), `PATCH /users/:id/role {roleCode}` → audit `ROLE_CHANGED` before/after, revoke session của user đó; `POST /users/:id/lock`, `/unlock` → `USER_LOCKED`, revoke session. Admin không tự khóa / tự hạ quyền chính mình (409).
- `GET /roles` (Admin) danh sách role + permissions (UC-A05 chỉ gán role có sẵn ở MVP; sửa ma trận permission là P1).
- Route stub `POST /internal/ping` `@RequireScopes('health:read')` để test SEC-06 trước Phase 3.

- [ ] **Step 1: Failing tests**
```ts
it('không cookie → GET /users 401; Staff → 403 + event ACCESS_DENIED', ...)
it('role do client gửi (body/header "role":"ADMIN") bị bỏ qua', ...)
it('TC-13: Admin đổi user Admin2 → STAFF: session cũ Admin2 bị 401, đăng nhập lại GET /users → 403, audit_logs có ROLE_CHANGED before ADMIN after STAFF', ...)
it('khóa tài khoản → session hiện tại của user bị 401, login → 401', ...)
it('SEC-06: POST /internal/ping không token → 401; token sai scope → 403; token đã revoke → 401', ...)
it('Admin tự khóa mình → 409', ...)
```
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(api): RBAC guards, service tokens, user management`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
