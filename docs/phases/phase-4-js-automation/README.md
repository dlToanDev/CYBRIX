# PHASE 4 — JavaScript Automation (học phần Ngôn ngữ kịch bản)

Đọc kèm [`docs/implementation-plan.md`](../../implementation-plan.md): Global Constraints, quyết định công nghệ, hợp đồng dùng chung (mục 3). Mọi task ở đây ngầm tuân theo các mục đó.

Ràng buộc riêng: **JS thuần ESM**, không TypeScript, không import code từ `apps/api`. Dependency duy nhất bắt buộc: `node-cron`. Test bằng `node --test scripts/test`. Mọi lệnh ghi có `--dry-run`. Token đọc từ env `CG_WORKER_TOKEN`.

## Thứ tự làm & tiến độ

| # | Task | Phụ thuộc | Trạng thái | Ngày xong |
|---|---|---|---|---|
| 4.1 | [Thư viện nền + CLI dispatcher (UC-F06)](task-4.1-thu-vien-nen-cli-dispatcher.md) | 0.4, 1.1 | `DONE` | 2026-11-23 |
| 4.2 | [`collect-logs.js` (UC-F01)](task-4.2-collect-logs-js.md) | 4.1, 1.4 | `DONE` | 2026-11-23 |
| 4.3 | [`process-logs.js` (UC-F02)](task-4.3-process-logs-js.md) | 4.1 | `DONE` | 2026-11-23 |
| 4.4 | [`sync-seats.js` (UC-F03)](task-4.4-sync-seats-js.md) | 4.1, 3.2 | `DONE` | 2026-11-23 |
| 4.5 | [`detect-rules.js` (UC-F05)](task-4.5-detect-rules-js.md) | 4.3 | `DONE` | 2026-11-23 |
| 4.6 | [`scheduler.js` + `job-history.js` + API automation runs (UC-F04, F12)](task-4.6-scheduler-js-job-history-js-api-automation-runs.md) | 4.1 | `DONE` | 2026-11-23 |
| 4.7 | [Script P1 — report, health, backup, alerts, retry (UC-F07, F08, F09, F10, F11)](task-4.7-script-p1-report-health-backup-alerts-retry.md) | 4.6 | `DONE` | 2026-11-23 |
| 4.8 | [Tài liệu & demo terminal môn Scripting](task-4.8-tai-lieu-demo-terminal-mon-scripting.md) | 4.1 → 4.7 | `DONE` | 2026-11-23 |

Cách làm: mở file task đầu tiên có phụ thuộc đã `DONE` → làm từng Step → chạy lệnh Verify → tick DoD → đổi `TODO` thành `DONE` ở cả file task lẫn bảng trên → commit.

## Điều kiện qua phase (gate)

- [x] 6 lệnh Node.js ở spec §14.2 chạy được từ terminal, có README và output thật
- [x] Test parser/dedup/job failure xanh, TC-12 xanh

## Kết quả kiểm thử

Dán output thật của các lệnh test/verify vào thư mục [`reports/`](reports/) (mỗi task một file `task-<số>.md` hoặc một file tổng của phase).

## Hoàn thành 2026-11-23

**8/8 task DONE.** Node tests 48/48; đã chạy đủ sáu lệnh §14.2 với API/Postgres/Web thật. [Báo cáo nghiệm thu](reports/phase-4.md) lưu output gốc và giới hạn. Rule candidates/fixtures được gắn SIMULATED; không có thông báo ra ngoài hay backup DB thật đã được khẳng định chạy khi chưa thực hiện.

`rules:detect --post` dùng API anomaly tối thiểu đã nối ở Phase 4; dashboard phân tích, điều tra/đóng cảnh báo và đánh giá analytics vẫn thuộc Phase 5.
