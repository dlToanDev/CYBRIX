# CyberGuard

Hệ thống quản lý Cyber Game: vận hành phòng máy, bảo mật web, giám sát ghế bằng xử lý ảnh, phân tích dữ liệu và tự động hóa bằng JavaScript. Tài liệu ở [`docs/`](docs/README.md); kế hoạch chi tiết ở [`docs/implementation-plan.md`](docs/implementation-plan.md).

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `apps/api` | NestJS 10 + Prisma 6 (PostgreSQL 16) — REST `/api/v1` |
| `apps/web` | React 18 + Vite 5 + Tailwind 3 |
| `services/image-processing` | Python/OpenCV/YOLO — quan sát ghế, CLI và đánh giá |
| `scripts` | JavaScript CLI, thu thập log, đồng bộ ghế, scheduler |
| `packages/shared-contracts` | Enum, event type, permission, JSON Schema dùng chung |
| `infra/` | Script khởi tạo DB cho Docker |
| `docs/` | Phân tích, sơ đồ, phase/task, báo cáo, tài liệu từng môn |

## Chạy dev

Yêu cầu: Node 22 (`.nvmrc`), npm 10, Docker; Python 3.11+ cho xử lý ảnh.

```bash
npm install
cp .env.example .env          # điền POSTGRES_PASSWORD, khớp DATABASE_URL/TEST_DATABASE_URL, và các SEED_* (mật khẩu ≥ 10 ký tự)
npm run db:up                 # Postgres 16 ở cổng host 55432 (tạo sẵn DB cyberguard + cyberguard_test)
npm run db:migrate            # prisma migrate deploy (KHÔNG dùng prisma db push)
npm run db:seed               # Admin admin / Staff staff1, staff2 / Customer customer01, customer02 + service token
npm run dev:api               # http://localhost:3000/api/v1/health
npm run dev:web               # http://localhost:5173 (proxy /api → :3000)
```

Camera cần `CAMERA_SECRET_KEY` là khóa base64 32 byte. Sinh một lần và lưu vào `.env`:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Giữ nguyên khóa để đọc lại nguồn camera đã mã hóa. API chỉ trả nguồn đã che. Camera chỉ gửi quan sát ghế, không điều khiển phiên hay thanh toán.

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

## Camera và tự động hóa

- `/cameras`: Admin khai báo nguồn, bật/tắt và vẽ ROI. Ảnh mẫu ROI chỉ được đọc trên trình duyệt.
- `/floor`: phân biệt phiên chơi và quan sát ghế; mất camera → `UNKNOWN`. Cảnh báo chỉ yêu cầu kiểm tra, không tự đóng phiên.
- `/security`: Admin xem log thật; `/automation`: lịch sử các tác vụ.
- [Python Vision](services/image-processing/README.md): cài đặt, chạy video, mô phỏng, đánh giá.
- [JavaScript CLI](scripts/README.md): từng lệnh, env, chạy thử, scheduler và khôi phục.

Theo dõi nghiệm thu trong [Phase 3](docs/phases/phase-3-image-processing/README.md) và [Phase 4](docs/phases/phase-4-js-automation/README.md). Đánh giá YOLO trên video phòng máy có nhãn là điều kiện riêng; kết quả mô phỏng không thay cho độ chính xác trên dữ liệu thật.

### Demo không cần camera hoặc video thật

```bash
npm run demo:vision                     # tự sinh video có ghế/người và quan sát SIMULATED, chạy offline
npm run demo:vision -- --live           # API dev đang chạy: camera/ROI → quan sát → sơ đồ → mismatch
```

Mở `/floor` và `/cameras` để xem dữ liệu DEMO. Live demo dùng replay lịch sử được ghi rõ, giữ nguyên ngưỡng mismatch 180 giây; heartbeat giữ tín hiệu 120 giây. Dừng demo rồi đợi 30 giây để thấy ghế UNKNOWN. Chi tiết ở [README Vision](services/image-processing/README.md).
