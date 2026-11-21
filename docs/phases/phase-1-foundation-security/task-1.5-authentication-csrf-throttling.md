# Task 1.5 — Authentication (UC-A01, A02, A03) + CSRF + throttling

**Phase:** [PHASE 1 — Foundation & Web Security](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 1.4

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** Create `src/modules/auth/{auth.controller,auth.service,password.service,session.store}.ts`, `src/common/guards/{session-auth.guard,csrf.guard}.ts`, `src/common/decorators/{public,current-actor}.ts`; Test `test/auth.e2e-spec.ts`

**Interfaces — Produces:**
- `POST /auth/login {username, password}` → 200 `{ user: {id, username, role, permissions[]} }`, set cookie `cg_sid` (HttpOnly, SameSite=Lax, Path=/, Secure theo env) + `cg_csrf` (không HttpOnly). Sai → 401 `{code:"UNAUTHENTICATED", message:"Tên đăng nhập hoặc mật khẩu không đúng"}` **giống hệt** cho user không tồn tại / sai mật khẩu / bị khóa.
- `POST /auth/logout` → 204, revoke session, xóa cookie. `GET /auth/me`. `POST /auth/change-password {currentPassword, newPassword}` (policy: ≥ 10 ký tự, không trùng username) → revoke mọi session khác.
- `PasswordService.hash(p): Promise<string>` (argon2id, memoryCost 19456, timeCost 2), `verify(hash, p): Promise<boolean>`; user không tồn tại vẫn verify với dummy hash (chống timing enumeration).
- `Actor = { kind: 'user'; id; role; permissions: Set<string> } | { kind: 'service'; id; name; scopes: Set<string> }` gắn vào `req.actor`.
- Token session: 32 byte random base64url, DB lưu sha256. Hết hạn: idle `SESSION_IDLE_MINUTES`, tuyệt đối `SESSION_ABSOLUTE_HOURS`.
- CSRF guard: method ≠ GET/HEAD/OPTIONS với actor user → header `X-CSRF-Token` phải khớp session, sai → 403 `CSRF_INVALID`. Service bearer bỏ qua CSRF.
- Throttle: `/auth/login` 10 req/phút/IP (429). Khóa tạm: 5 lần sai liên tiếp → `locked_until = now + 15 phút`. Mỗi lần: event `AUTH_LOGIN_FAILED` (metadata `{username, reason: 'BAD_CREDENTIALS'|'LOCKED'|'UNKNOWN_USER'}` — không chứa password) / `AUTH_LOGIN_SUCCESS`.

- [ ] **Step 1: Failing tests**
```ts
it('login đúng → cookie cg_sid HttpOnly + SameSite=Lax; /auth/me trả role ADMIN', ...)
it('sai mật khẩu và user không tồn tại trả cùng status + body', ...)
it('SEC-05: 5 lần sai → lần 6 dù đúng mật khẩu vẫn 401; có 5 event AUTH_LOGIN_FAILED', ...)
it('SEC-05: >10 request/phút cùng IP → 429 RATE_LIMITED', ...)
it('SEC-10: session quá hạn idle (giả lập last_seen_at lùi) → /auth/me 401', ...)
it('logout xong dùng lại cookie cũ → 401', ...)
it('POST có cookie nhưng thiếu X-CSRF-Token → 403 CSRF_INVALID', ...)
it('change-password: mật khẩu mới 9 ký tự → 422; thành công → session khác bị revoke', ...)
it('response login/me không chứa password_hash', ...)
```
- [ ] **Step 2–4:** FAIL → implement → PASS.
- [ ] **Step 5: Commit** `feat(api): cookie session auth, csrf, login throttling and lockout`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
