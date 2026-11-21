# CyberGuard

Hệ thống quản lý Cyber Game: vận hành phòng máy, bảo mật web, giám sát ghế bằng xử lý ảnh, phân tích dữ liệu và tự động hóa bằng JavaScript. Tài liệu ở [`docs/`](docs/README.md); kế hoạch chi tiết ở [`docs/implementation-plan.md`](docs/implementation-plan.md).

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `apps/api` | NestJS 10 + Prisma 6 (PostgreSQL 16) — REST `/api/v1` |
| `apps/web` | React 18 + Vite 5 + Tailwind 3 |
| `packages/shared-contracts` | Enum, event type, permission, JSON Schema dùng chung |
| `infra/` | Script khởi tạo DB cho Docker |
| `docs/` | Phân tích, sơ đồ, phase/task, báo cáo, tài liệu từng môn |

## Chạy dev

Yêu cầu: Node 22 (`.nvmrc`), npm 10, Docker.

```bash
npm install
cp .env.example .env          # điền POSTGRES_PASSWORD, khớp DATABASE_URL/TEST_DATABASE_URL, và các SEED_* (mật khẩu ≥ 10 ký tự)
npm run db:up                 # Postgres 16 ở cổng host 55432 (tạo sẵn DB cyberguard + cyberguard_test)
npm run db:migrate            # prisma migrate deploy (KHÔNG dùng prisma db push)
npm run db:seed               # Admin admin / Staff staff1, staff2 / Customer customer01, customer02 + service token
npm run dev:api               # http://localhost:3000/api/v1/health
npm run dev:web               # http://localhost:5173 (proxy /api → :3000)
```

Đăng nhập bằng `admin` + giá trị `SEED_ADMIN_PASSWORD` trong `.env`. Seed từ chối chạy khi `NODE_ENV=production`.

## Kiểm thử

```bash
npm run lint
npm test                                   # unit (API Jest + Web Vitest)
npm -w apps/api run test:e2e               # e2e API với Postgres thật (schema tạm e2e_<timestamp> trong cyberguard_test, tự xóa)
npx -w apps/web playwright install chromium   # lần đầu
npm -w apps/web run test:e2e               # Playwright: dựng schema e2e_web + API :3100 + Vite :5174
```

Không commit `.env`, video thật hay dữ liệu cá nhân.
