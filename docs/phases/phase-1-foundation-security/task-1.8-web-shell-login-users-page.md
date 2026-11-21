# Task 1.8 — Web shell + Login + Users page

**Phase:** [PHASE 1 — Foundation & Web Security](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 1.5, 1.6

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Create `apps/web/` (Vite React TS), `tailwind.config.ts`, `src/api/client.ts`, `src/auth/{AuthProvider,RequirePermission}.tsx`, `src/layout/{AppLayout,Sidebar,TopBar}.tsx`, `src/components/{StatusBadge,ConfirmDialog,DataTable,EmptyState,ErrorState,DemoBadge,MoneyText,Toast}.tsx`, `src/pages/login/LoginPage.tsx`, `src/pages/users/UsersPage.tsx`; Test `src/**/*.test.tsx`, `e2e/auth.spec.ts`

**Interfaces — Produces:**
- `apiFetch<T>(path: string, init?: RequestInit & { idempotencyKey?: string }): Promise<T>` — `credentials: 'include'`, tự gắn `X-CSRF-Token` từ cookie `cg_csrf` cho method ghi, ném `ApiError { status, code, message, requestId }`.
- `useAuth(): { user, permissions: Set<string>, login(u,p), logout() }`; `<RequirePermission code="users.manage">` (chỉ để ẩn UI — backend vẫn chặn).
- `<MoneyText vnd={15000} />` → `15.000 ₫` (`Intl.NumberFormat('vi-VN')`); `formatLocal(isoUtc)` theo `APP_TIMEZONE`.
- Vite dev proxy `/api` → `http://localhost:3000` (cùng origin, cookie SameSite hoạt động).

- [ ] **Step 1: Failing tests**
```tsx
it('LoginPage: submit rỗng → hiện "Vui lòng nhập tên đăng nhập" và không gọi API', ...)
it('LoginPage: API 401 → hiện message chung, không tiết lộ user tồn tại', ...)
it('Sidebar với role STAFF không có mục "Người dùng", "Bảng giá"(sửa), "Security"', ...)
it('MoneyText 15000 → "15.000 ₫"', ...)
it('UsersPage: khóa tài khoản phải qua ConfirmDialog; loading/empty/error hiển thị đúng', ...)
// e2e/auth.spec.ts (Playwright, API+DB thật)
test('admin đăng nhập → /dashboard; logout → về /login; vào /users khi chưa login → /login', ...)
```
- [ ] **Step 2–4:** FAIL → implement → PASS (`npm -w apps/web test`, `npx playwright test e2e/auth.spec.ts`).
- [ ] **Step 5:** Cập nhật `README.md` mục "Chạy dev" (copy `.env.example`, `npm run db:up`, `db:migrate`, `db:seed`, `npm -w apps/api run start:dev`, `npm -w apps/web run dev`, tài khoản demo lấy từ biến env bạn tự đặt).
- [ ] **Step 6: Verify gate Phase 1** — clone sạch vào thư mục tạm, làm đúng README, login Admin/Staff được; `git log -p | grep -iE 'password=|token=' ` không ra secret thật; CI xanh.
- [ ] **Step 7: Commit** `feat(web): app shell, login, users management`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
