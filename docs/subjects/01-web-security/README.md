# Học phần 1 — Phát triển phần mềm Web an toàn

**Đề tài:** Phát triển hệ thống quản lý Cyber Game an toàn và bảo mật trên nền tảng Web.
**Trọng tâm:** nghiệp vụ Web, xác thực, RBAC + object-level authorization, giao dịch tiền (transaction, idempotency), secure API, audit.
**Sản phẩm bảo vệ:** Web + API + ERD + kiểm thử bảo mật.

## Mã nguồn thuộc môn
- `apps/api/` (NestJS + Prisma + PostgreSQL), `apps/web/` (React + TS + Tailwind)
- `apps/api/prisma/` (schema, migration, constraint/trigger), `apps/api/test/*.e2e-spec.ts`, `apps/web/e2e/`

## Use case phụ trách
- **P0:** UC-A01→A07, UC-B01→B10, UC-C01→C05 (+ phần API của C06)
- **P1:** UC-A08→A10, UC-B11→B13, UC-C06→C11 · **P2:** UC-A11, B14, C12, C13

## Phase / task liên quan
| Phase | Task |
|---|---|
| [Phase 0](../../phases/phase-0-analysis/README.md) | 0.2 requirements, 0.3 ERD/sequence, 0.4 OpenAPI |
| [Phase 1](../../phases/phase-1-foundation-security/README.md) | 1.1 → 1.8 (toàn bộ) |
| [Phase 2](../../phases/phase-2-cyber-operations/README.md) | 2.1 → 2.10 (toàn bộ) |
| [Backlog P1](../../phases/backlog-p1/README.md) | B12, C10, B11, C06, A08… |
| [Phase 6](../../phases/phase-6-integration-defense/README.md) | 6.2 threat model + security test, 6.3 báo cáo |

## Bằng chứng cần thu (`evidence/`)
- [ ] ERD + use case + activity/sequence mở phiên, kết thúc phiên, nạp tiền
- [ ] Ma trận phân quyền + ảnh 403 khi Staff sửa bảng giá (SEC-01/TC-06)
- [ ] Kết quả test SEC-01 → SEC-10 và TC-01 → TC-07, TC-13, TC-14 (output thật)
- [ ] Demo 2 request kết thúc phiên song song → chỉ trừ tiền 1 lần
- [ ] Threat model STRIDE + `npm audit` output
- [ ] Ảnh UI: Login, Floor, Sessions, Customers, Users, Pricing

## Không trùng với môn khác
Không trình bày pipeline camera, rule analytics hay CLI script là đóng góp của môn này — chỉ nói tới các endpoint nội bộ (`/internal/*`) ở góc độ **xác thực service token và phân quyền scope**.
