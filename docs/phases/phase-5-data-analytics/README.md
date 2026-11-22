# PHASE 5 — Data Analytics & Security Dashboard (học phần Phân tích dữ liệu)

Đọc kèm [`docs/implementation-plan.md`](../../implementation-plan.md): Global Constraints, quyết định công nghệ, hợp đồng dùng chung (mục 3). Mọi task ở đây ngầm tuân theo các mục đó.

## Thứ tự làm & tiến độ

| # | Task | Phụ thuộc | Trạng thái | Ngày xong |
|---|---|---|---|---|
| 5.1 | [Synthetic dataset có nhãn](task-5.1-synthetic-dataset-co-nhan.md) | 0.4 | `DONE` | 2026-11-23 |
| 5.2 | [Ingest + data quality (UC-E01, E02)](task-5.2-ingest-data-quality.md) | 5.1 | `DONE` | 2026-11-23 |
| 5.3 | [Features + rules (UC-E04, E05, E06, E07, E09)](task-5.3-features-rules.md) | 5.2 (+ fixture parity của 4.5) | `DONE` | 2026-11-23 |
| 5.4 | [Evaluation + EDA notebooks (UC-E10, E11, đánh giá spec §13.4)](task-5.4-evaluation-eda-notebooks.md) | 5.3 | `DONE` | 2026-11-23 |
| 5.5 | [API anomalies, alerts lifecycle, analytics overview (UC-E03, E08)](task-5.5-api-anomalies-alerts-lifecycle-analytics-overview.md) | 3.3, 4.5 | `DONE` | 2026-11-23 |
| 5.6 | [Web Security & Analytics dashboard](task-5.6-web-security-analytics-dashboard.md) | 5.5 | `DONE` | 2026-11-23 |
| 5.7 | [Isolation Forest (UC-E13)](task-5.7-isolation-forest.md) | 5.4 | `DONE` | 2026-11-23 |

Cách làm: mở file task đầu tiên có phụ thuộc đã `DONE` → làm từng Step → chạy lệnh Verify → tick DoD → đổi `TODO` thành `DONE` ở cả file task lẫn bảng trên → commit.

## Điều kiện qua phase (gate)

- [x] Báo cáo phân tích + dashboard thật + alert review + case study
- [x] TC-08, TC-15 xanh; ≥ 5 nhóm bất thường có kịch bản test

## Kết quả kiểm thử

Dán output thật của các lệnh test/verify vào thư mục [`reports/`](reports/) (mỗi task một file `task-<số>.md` hoặc một file tổng của phase).
