# CyberGuard — Giả định & quyết định

Các mục ở đây là giả định **có thể cấu hình**; đổi giả định thì cập nhật file này và test liên quan.

## 1. Quyết định công nghệ (spec §21)

| # | Chủ đề | Quyết định | Lý do / rủi ro |
|---|---|---|---|
| 1 | Package manager | npm workspaces (npm 10, Node 22) | Có sẵn cùng Node |
| 2 | ORM | Prisma + `prisma migrate`. Partial unique index, CHECK, exclusion constraint, trigger append-only viết bằng SQL thô trong migration. **Cấm `prisma db push`** | Schema dễ đọc; rủi ro: Prisma không biểu diễn được các ràng buộc SQL thô → test `db-constraints` bảo vệ |
| 3 | Auth | Cookie session lưu phía server (`auth_sessions`), cookie `cg_sid` HttpOnly + SameSite=Lax (+ Secure khi `COOKIE_SECURE=true`); CSRF double-submit (`cg_csrf` + header `X-CSRF-Token`) | Thu hồi tức thì khi khóa/đổi quyền; rủi ro: cần sticky DB, chấp nhận được với 1 instance |
| 4 | Thanh toán MVP | Trả sau; kết thúc phiên chọn `WALLET` / `CASH` / `DEFERRED` | Theo spec §5 |
| 5 | Thời gian/tiền | UTC ISO 8601; VND số nguyên (`BIGINT` cho số dư/số tiền); giá theo giờ; làm tròn lên 1 VND | Theo spec |
| 6 | Ghế | 1 máy ↔ 1 ghế (`seats.station_id` UNIQUE, nullable) | Theo spec |
| 7 | Seat event | `POST /api/v1/internal/seat-observations`, Bearer service token scope `seat:observe`, `event_id` UNIQUE | Theo spec |
| 8 | Ngưỡng mismatch | `SEAT_MISMATCH_THRESHOLD_SECONDS=180` | Theo spec |
| 9 | Video test | Video nhóm tự quay có đồng ý / có license, đặt `datasets/samples/` (gitignored) | Quyền riêng tư |
| 10 | Analytics | Rule-first; Isolation Forest chỉ P2 | Theo spec |
| 11 | Deploy | Docker Compose local; production P2 | Theo spec |
| 12 | Realtime | SSE `GET /api/v1/stream` | Một chiều server→client là đủ |
| 13 | Cảnh báo | `security_alerts.category = SECURITY | OPERATIONAL` | Xem requirements §7 #2 |

## 2. Giả định cấu hình & dữ liệu

| Biến / mục | Giá trị mặc định | Ghi chú |
|---|---|---|
| Cổng Postgres trên host | `55432` | 5432/5433 trên máy dev đã bị dự án khác chiếm |
| Cổng API / Web dev | `3000` / `5173` | Vite proxy `/api` → API |
| `APP_TIMEZONE` | `Asia/Ho_Chi_Minh` | Hiển thị + "doanh thu hôm nay" |
| `SESSION_IDLE_MINUTES` / `SESSION_ABSOLUTE_HOURS` | 30 / 12 | Phiên đăng nhập |
| Khóa tạm đăng nhập | 5 lần sai liên tiếp → khóa 15 phút | Không tiết lộ trạng thái khóa trong thông báo |
| Rate limit login | 10 request/phút/IP | 429 |
| Mật khẩu | ≥ 10 ký tự, không trùng username, Argon2id | |
| `CAMERA_STALE_SECONDS` | 30 | Phase 3 |
| Giờ hành chính (rule off-hours) | 07:00–23:00 giờ VN | Phase 4/5 |
| Seed phòng máy | Zone `STD` "Gaming thường" PC-01→PC-20 (10.000 VND/giờ); zone `VIP` PC-21→PC-24 (15.000 VND/giờ); ghế S-01→S-24 gán 1-1 | Giá demo, không phải giá thị trường |
| Seed người dùng | 1 Admin (`admin`), 2 Staff (`staff1`, `staff2`), 20 khách mô phỏng, 2 tài khoản Customer (`customer01`, `customer02`) | Mật khẩu lấy từ env `SEED_*_PASSWORD`, seed từ chối khi `NODE_ENV=production` |
| Nạp tiền | 1.000 → 10.000.000 VND/lần, phương thức `CASH` hoặc `DEMO_TRANSFER` | `DEMO_TRANSFER` là giả lập, không phải ngân hàng thật |
| Giá | 1 → 1.000.000 VND/giờ | |

## 3. Giả định khác

- Mọi khách seed có `is_simulated = true`; UI gắn badge "Dữ liệu demo".
- Không có PC Agent: trạng thái máy chỉ gồm `NORMAL/MAINTENANCE`, không có Online/Offline.
- Một instance API (không cần distributed lock ngoài DB).
- Hủy phiên (`CANCELLED`) để ở Backlog P1.


## Phase 3–4 (2026-11-23)

- Thời điểm `state_since` tách khỏi `last_observed_at`: heartbeat làm mới tình trạng kết nối mà không khởi động lại bộ đếm lệch ghế/phiên. Quan sát cùng timestamp được lưu stale để không lật trạng thái theo thứ tự request.
- Monitor xử lý camera stale trước mismatch, khóa camera trước ghế và phát SSE sau commit. Camera mới chưa nhận quan sát giữ UNKNOWN; camera tắt/đổi nguồn đưa trạng thái ghế về UNKNOWN.
- `CAMERA_SECRET_KEY` là base64 32 byte AES-256-GCM, giữ ổn định qua lần khởi động. API không có endpoint trả nguồn camera thô. Python dùng cấu hình nguồn cục bộ; ảnh mẫu vẽ ROI không tải lên API.
- API tạo anomaly và đọc cảnh báo được triển khai tối thiểu sớm để `rules:detect --post`/`alerts:send` ở Phase 4 chạy thật. Dashboard phân tích, vòng đời xử lý cảnh báo và đánh giá analytics vẫn ở Phase 5.
- Chưa có video phòng máy có nhãn/quyền sử dụng trong repo. Công cụ đánh giá được kiểm thử và có đo baseline/smoothing bằng FakeDetector trên video tổng hợp, ghi rõ SIMULATED. Các số này không đại diện độ chính xác/FPS của YOLO; task 3.8 và gate dữ liệu thật còn mở.
- Mã hiện thực nằm trong feature branch hiện có; chưa tạo commit, push hay merge trong lượt này. Evidence/báo cáo được lưu trong docs để người dùng kiểm tra.
