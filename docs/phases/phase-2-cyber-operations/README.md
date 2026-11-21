# PHASE 2 — Cyber Operations MVP

Đọc kèm [`docs/implementation-plan.md`](../../implementation-plan.md): Global Constraints, quyết định công nghệ, hợp đồng dùng chung (mục 3). Mọi task ở đây ngầm tuân theo các mục đó.

## Thứ tự làm & tiến độ

| # | Task | Phụ thuộc | Trạng thái | Ngày xong |
|---|---|---|---|---|
| 2.1 | [Schema vận hành + seed phòng máy](task-2.1-schema-van-hanh-seed-phong-may.md) | Phase 1 xong | `DONE` | 2026-11-22 |
| 2.2 | [Zones, Stations, Seats, Maintenance (UC-B01, B02, B03, B10)](task-2.2-zones-stations-seats-maintenance.md) | 2.1 | `DONE` | 2026-11-22 |
| 2.3 | [Pricing (UC-B06)](task-2.3-pricing.md) | 2.1 | `DONE` | 2026-11-22 |
| 2.4 | [Billing thuần (UC-B09)](task-2.4-billing-thuan.md) | 1.2 (module thuần, làm song song được) | `DONE` | 2026-11-22 |
| 2.5 | [Idempotency + Ledger + Customers + Top-up (UC-C01, C02, C03, C05)](task-2.5-idempotency-ledger-customers-top-up.md) | 2.1 | `DONE` | 2026-11-22 |
| 2.6 | [Mở phiên (UC-B07, B05)](task-2.6-mo-phien.md) | 2.2, 2.3 | `DONE` | 2026-11-22 |
| 2.7 | [Kết thúc phiên + thanh toán (UC-B08, B09, C04, C05)](task-2.7-ket-thuc-phien-thanh-toan.md) | 2.4, 2.5, 2.6 | `DONE` | 2026-11-22 |
| 2.8 | [Floor plan read model, Dashboard summary, SSE](task-2.8-floor-plan-read-model-dashboard-summary-sse.md) | 2.6 | `DONE` | 2026-11-22 |
| 2.9 | [Customer scope & IDOR (UC-C06 phần P0, SEC-02, TC-07)](task-2.9-customer-scope-idor.md) | 2.5, 2.7 | `DONE` | 2026-11-22 |
| 2.10 | [Web vận hành — Floor, Sessions, Customers, Stations, Pricing, Dashboard (UC-B04, B05, B07, B08, C01–C03, B01–B03, B06, B10)](task-2.10-web-van-hanh-floor-sessions-customers-stations-pri.md) | 2.2 → 2.9 | `DONE` | 2026-11-22 |

Cách làm: mở file task đầu tiên có phụ thuộc đã `DONE` → làm từng Step → chạy lệnh Verify → tick DoD → đổi `TODO` thành `DONE` ở cả file task lẫn bảng trên → commit.

## Điều kiện qua phase (gate)

- [x] Một luồng mở → đóng → thu tiền end-to-end bằng Web (Playwright `operations.spec.ts`)
- [x] TC-01 → TC-07 và TC-14 xanh

## Kết quả kiểm thử

Dán output thật của các lệnh test/verify vào thư mục [`reports/`](reports/) (mỗi task một file `task-<số>.md` hoặc một file tổng của phase).
