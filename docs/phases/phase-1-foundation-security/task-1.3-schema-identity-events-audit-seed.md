# Task 1.3 — Schema identity + events/audit + seed

**Phase:** [PHASE 1 — Foundation & Web Security](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 1.2

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:**
- Create: `apps/api/prisma/schema.prisma`, migration `0001_identity`, `prisma/seed.ts`
- Test: `apps/api/test/db-constraints.e2e-spec.ts`

**Bảng (Prisma model → tên bảng snake_case):**
- `roles(id, code UNIQUE, name)`, `permissions(id, code UNIQUE, description)`, `role_permissions(role_id, permission_id, PK kép)`
- `users(id uuid, username UNIQUE citext, email UNIQUE NULL, password_hash, role_id FK, status ENUM ACTIVE|LOCKED, failed_login_count int, locked_until timestamptz NULL, password_changed_at, created_at, updated_at)`
- `auth_sessions(id uuid, token_hash char(64) UNIQUE, user_id FK, csrf_token_hash, created_at, last_seen_at, expires_at, revoked_at NULL, ip, user_agent)`
- `service_tokens(id, name, token_hash UNIQUE, scopes text[], created_at, revoked_at NULL)`
- `system_events(id bigserial, event_id text UNIQUE, event_type, severity ENUM INFO|LOW|MEDIUM|HIGH|CRITICAL, source ENUM API|VISION|WORKER|ANALYTICS|SIMULATED, actor_id NULL, actor_type ENUM USER|SERVICE|SYSTEM, entity_type NULL, entity_id NULL, request_id NULL, ip NULL, occurred_at timestamptz, metadata jsonb)` INDEX `(occurred_at, id)`, `(event_type, occurred_at)`
- `audit_logs(id bigserial, actor_id, action, entity_type, entity_id, before_redacted jsonb NULL, after_redacted jsonb NULL, request_id, occurred_at)`
- SQL thô: trigger `forbid_mutation()` `BEFORE UPDATE OR DELETE` trên `audit_logs`, `system_events` → `RAISE EXCEPTION 'append-only'`.

**Seed:** roles ADMIN/STAFF/CUSTOMER + permissions theo `permissions.json`; user `admin`, `staff1`, `staff2` với mật khẩu từ `SEED_ADMIN_PASSWORD`/`SEED_STAFF_PASSWORD` (thiếu → seed lỗi rõ ràng); service tokens `vision`, `worker`, `analytics` từ env `SEED_*_TOKEN` (lưu sha256). `NODE_ENV=production` → seed thoát mã 1.

- [ ] **Step 1: Failing tests**
```ts
it('UPDATE audit_logs bị DB từ chối', () => expect(prisma.$executeRaw`UPDATE audit_logs SET action='x'`).rejects.toThrow(/append-only/));
it('DELETE system_events bị DB từ chối', ...)
it('seed tạo đủ permission của ADMIN = toàn bộ permissions.json', ...)
it('seed từ chối khi NODE_ENV=production', ...)   // spawn ts-node seed, expect exit code 1
it('không có cột nào lưu password dạng thô: users.password_hash bắt đầu bằng $argon2id$', ...)
```
- [ ] **Step 2:** Run → FAIL. **Step 3:** Viết schema/migration/seed. **Step 4:** `npx prisma migrate dev` + test → PASS.
- [ ] **Step 5: Commit** `feat(db): identity, events, audit schema with append-only triggers`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
