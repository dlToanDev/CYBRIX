# Task 1.2 — API skeleton — config, error filter, request-id, security headers, health

**Phase:** [PHASE 1 — Foundation & Web Security](README.md) · **Trạng thái:** `DONE` · **Phụ thuộc:** 1.1

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:**
- Create: `apps/api/` (Nest CLI), `src/config/env.ts`, `src/common/filters/all-exceptions.filter.ts`, `src/common/interceptors/request-id.middleware.ts`, `src/modules/health/health.controller.ts`, `src/prisma/prisma.service.ts`
- Test: `apps/api/test/health.e2e-spec.ts`, `apps/api/test/errors.e2e-spec.ts`

**Interfaces:**
- Produces: `loadEnv(): Env` (zod; thiếu biến bắt buộc → process exit với thông báo không in giá trị); `PrismaService`; `ClsService` key `requestId`; error body chuẩn mục 3; global prefix `/api/v1`; `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })` trả 422 `VALIDATION_FAILED`.

- [ ] **Step 1: Write failing tests**
```ts
it('GET /api/v1/health → 200 {status:"ok", db:"up"} và không chứa DATABASE_URL', ...)
  expect(res.body).toEqual({ status: 'ok', db: 'up', version: expect.any(String) });
  expect(JSON.stringify(res.body)).not.toMatch(/postgres:\/\//);
it('route không tồn tại → 404 với error.code NOT_FOUND và requestId', ...)
it('lỗi nội bộ (route test-only ném Error) → 500 INTERNAL, body không có "stack" hay đường dẫn file', ...)
  expect(JSON.stringify(res.body)).not.toMatch(/at \w+ \(|\/src\//);
it('echo X-Request-Id client gửi; sinh mới dạng req_ nếu thiếu', ...)
it('response có header helmet: x-content-type-options nosniff, CSP default-src self', ...)
it('CORS: Origin ngoài CORS_ORIGINS không nhận Access-Control-Allow-Origin', ...)
```
- [ ] **Step 2:** `npm -w apps/api run test:e2e -- health errors` → FAIL.
- [ ] **Step 3: Implement** như Interfaces. Route ném lỗi test-only chỉ đăng ký khi `NODE_ENV=test`. Log lỗi server-side kèm `requestId` (pino/Nest logger), không log body chứa password.
- [ ] **Step 4:** Chạy lại → PASS.
- [ ] **Step 5: Commit** `feat(api): skeleton with health, error filter, request id, helmet`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
