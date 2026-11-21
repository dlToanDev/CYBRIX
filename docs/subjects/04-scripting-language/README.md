# Học phần 4 — Ngôn ngữ kịch bản (JavaScript / Node.js)

**Đề tài:** Xây dựng hệ thống kịch bản tự động hóa thu thập, xử lý và đồng bộ dữ liệu Cyber Game bằng JavaScript.
**Trọng tâm:** script CLI `.js` thuần chạy độc lập (không phải code NestJS), fs/streams, HTTP + retry, cron + mutex, CSV/JSON, checkpoint/idempotency.
**Sản phẩm bảo vệ:** bộ script CLI + scheduler + test + tài liệu sử dụng.

## Mã nguồn thuộc môn
- `scripts/src/` (cli, collect-logs, process-logs, sync-seats, detect-rules, scheduler, job-history, generate-report, backup-database, check-status, send-alerts, retry-jobs)
- `scripts/src/lib/` (args, logger, http, jsonl, atomic-write, checkpoint, lock, rules), `scripts/test/`, `scripts/scheduler.config.json`

## Use case phụ trách
- **P0:** UC-F01→F06 · **P1:** UC-F07→F12

## Phase / task liên quan
| Phase | Task |
|---|---|
| [Phase 0](../../phases/phase-0-analysis/README.md) | 0.3 `usecase-scripting` |
| [Phase 4](../../phases/phase-4-js-automation/README.md) | 4.1 → 4.8 (toàn bộ) |
| [Phase 6](../../phases/phase-6-integration-defense/README.md) | 6.1 bước 5 demo, 6.3 báo cáo |

## Bằng chứng cần thu (`evidence/`)
- [ ] Ảnh/log terminal thật của 6 lệnh spec §14.2 (`--help`, `logs:collect --dry-run`, `logs:process`, `seats:sync --dry-run`, `report:daily`, `health:check`)
- [ ] Minh họa chạy lại không nhân đôi dữ liệu (TC-12) và resume từ checkpoint sau khi lỗi giữa chừng
- [ ] Scheduler: job chạy đè bị SKIPPED, job lỗi không làm dừng scheduler, lịch sử job
- [ ] Output `node --test scripts/test`
- [ ] Bảng kỹ thuật JS: streams/readline, async iterator, `fetch` + `AbortSignal.timeout`, `Promise.allSettled`, `child_process.spawn` với mảng args, `node-cron`, lock file, atomic write, exit codes
- [ ] Backup PostgreSQL có checksum, không lộ mật khẩu trong log/args

## Không trùng với môn khác
Không nhận API NestJS là bài làm của môn này (dù cùng JavaScript). Script chỉ gọi API qua service token; phần đánh giá rule (P/R/F1) thuộc môn Phân tích dữ liệu.
