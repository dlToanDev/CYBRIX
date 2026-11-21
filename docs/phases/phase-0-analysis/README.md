# PHASE 0 — Phân tích, kiến trúc, quản trị phạm vi

Đọc kèm [`docs/implementation-plan.md`](../../implementation-plan.md): Global Constraints, quyết định công nghệ, hợp đồng dùng chung (mục 3). Mọi task ở đây ngầm tuân theo các mục đó.

Không viết code ứng dụng. Mỗi task kết thúc bằng một lệnh kiểm tra cụ thể.

## Thứ tự làm & tiến độ

| # | Task | Phụ thuộc | Trạng thái | Ngày xong |
|---|---|---|---|---|
| 0.1 | [Khởi tạo repo & audit](task-0.1-khoi-tao-repo-audit.md) | — | `DONE` | 2026-11-22 |
| 0.2 | [Requirements + Assumptions](task-0.2-requirements-assumptions.md) | 0.1 | `DONE` | 2026-11-22 |
| 0.3 | [Architecture + 11 diagrams + state machines](task-0.3-architecture-11-diagrams-state-machines.md) | 0.2 | `DONE` | 2026-11-22 |
| 0.4 | [API contract + shared-contracts](task-0.4-api-contract-shared-contracts.md) | 0.2, 0.3 | `DONE` | 2026-11-22 |
| 0.5 | [UI sitemap, test plan, traceability](task-0.5-ui-sitemap-test-plan-traceability.md) | 0.2, 0.3, 0.4 | `DONE` | 2026-11-22 |

Cách làm: mở file task đầu tiên có phụ thuộc đã `DONE` → làm từng Step → chạy lệnh Verify → tick DoD → đổi `TODO` thành `DONE` ở cả file task lẫn bảng trên → commit.

## Điều kiện qua phase (gate)

**Gate Phase 0:** tài liệu không mâu thuẫn trạng thái/tiền/ownership; người review đọc `requirements.md` + `architecture.md` trả lời được "ai được sửa số dư?" → chỉ `LedgerService` trong API.

## Kết quả kiểm thử

Dán output thật của các lệnh test/verify vào thư mục [`reports/`](reports/) (mỗi task một file `task-<số>.md` hoặc một file tổng của phase).
