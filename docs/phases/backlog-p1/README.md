# BACKLOG P1 (sau khi P0 qua gate Phase 2; làm xen trước Phase 6 nếu còn thời gian)

Đọc kèm [`docs/implementation-plan.md`](../../implementation-plan.md): Global Constraints, quyết định công nghệ, hợp đồng dùng chung (mục 3). Mọi task ở đây ngầm tuân theo các mục đó.

Mỗi mục là một task theo cùng khuôn TDD; thứ tự ưu tiên:

| Thứ tự | UC | Nội dung quyết định sẵn | Test chính |
|---|---|---|---|
| 1 | B12 | `POST /gaming-sessions/:id/pause` / `/resume` (Idempotency-Key); `paused_at`, cộng `total_paused_seconds`; ENDED → 409 | pause 2 lần → 1 lần có hiệu lực; billing trừ thời gian dừng |
| 2 | C10 | `POST /wallets/:customerId/refunds {originalTransactionId, amountVnd ≤ gốc − đã hoàn, reason ≥ 10}` quyền `wallet.adjust`, ledger REFUND bù trừ, event `REFUND_CONFIRMED` | hoàn vượt gốc → 422; Staff → 403 |
| 3 | B11 | `POST /gaming-sessions/:id/move {targetStationId}`: khóa 2 station theo thứ tự `id` tăng dần, bảng `session_station_history`, cùng giá; khác zone/giá → 409 `PRICE_SEGMENT_NOT_ENABLED` (chưa bật tính phân đoạn) | chuyển chéo đồng thời không deadlock |
| 4 | C06, `/my-account` | Portal khách: số dư, lịch sử phiên/giao dịch | IDOR như 2.9 |
| 5 | A08, E12 | Tra cứu nâng cao + xuất CSV events (`GET /events/export`, giới hạn 31 ngày, audit hành động xuất) | Staff → 403 |
| 6 | C07–C09 | products/orders/order_items, giá snapshot trên item, trừ ví/thu tiền như payment | order 2 lần cùng key |
| 7 | C11 | Báo cáo doanh thu & đối soát ca (`/reports/shift?from&to`) | tổng = Σ payments CONFIRMED |
| 8 | A09, A10, B13 | Reset mật khẩu (adapter email mock ghi file, token 15 phút 1 lần), policy phiên cấu hình, lịch sử máy | token dùng lại → 400 |

P2 (B14–B16, C12, C13, D12, D13, A11, E13 ngoài 5.7): chỉ ghi vào `docs/requirements.md` mục "Hướng phát triển", **không** triển khai trong đồ án trừ khi giảng viên yêu cầu.

---

## Điều kiện qua phase (gate)

- [ ] Chỉ bắt đầu sau khi gate Phase 2 đạt; mỗi mục làm theo khuôn TDD như các task khác (tách thành file `task-p1-<UC>.md` khi bắt đầu)

## Kết quả kiểm thử

Dán output thật của các lệnh test/verify vào thư mục [`reports/`](reports/) (mỗi task một file `task-<số>.md` hoặc một file tổng của phase).
