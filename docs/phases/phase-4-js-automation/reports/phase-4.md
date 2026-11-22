# Báo cáo Phase 4 — JavaScript Automation

**Ngày:** 2026-11-23. **Trạng thái:** DONE, 8/8 task; gate CLI và TC-12 đã qua.

## Bàn giao

Bộ JavaScript ESM độc lập ở `scripts/` có 11 lệnh CLI: thu thập log, streaming JSONL/CSV normalization, đồng bộ ghế, 5 rule, báo cáo ngày, health, backup, thông báo, retry, scheduler và lịch sử job. Có `--help`, `--dry-run`, exit code, timeout/retry, output root, atomic write/checkpoint/fsync, mutex và lịch sử RUNNING/SUCCEEDED/FAILED/SKIPPED. Token phân scope qua env; mặc định thông báo webhook dùng outbox SIMULATED khi chưa cấu hình đích thật.

Đã nối API thật cho run history, anomaly ingestion/idempotency và scoped alert reads. Admin xem `/automation` và `/security`. Dữ liệu mô phỏng và candidate được gắn nhãn, không kết luận gian lận hay sửa phiên/tiền từ worker.

## Kết quả kiểm thử

- `node --test scripts/test`: **48 passed, 0 failed, 0 skipped**, 27.6125 giây. [Output TAP](../../../subjects/04-scripting-language/reports/node-test.tap).
- 100.000 dòng trong subprocess `--max-old-space-size=64`: processed=100000, failed=0. Giới hạn 64 MiB áp dụng V8 heap, không phải RSS.
- TC-12: 1.200 event/3 trang, replay ghi 0 dòng; cursor cuối null vẫn lấy được event mới ở lần sau. Lỗi sau fsync/trước checkpoint, page 2 hết retry và dòng cuối ghi dở đều khôi phục không nhân đôi.
- Parser/timezone/CSV multiline, path traversal/symlink/dangling symlink, dry-run không POST/ghi history/lock/checkpoint; che bí mật trong JSON/URI/Bearer; 5 rule/cooldown/parity fixture đã kiểm tra.
- Scheduler overlap → SKIPPED, job lỗi/timeout → FAILED nhưng job sau vẫn chạy; SIGINT/stop chờ job; API hỏng vẫn có history local; retry có giới hạn và run key mới.
- API gate chung: 193/193 passed; API unit 32/32; Web unit 47/47; Playwright 8/8. OpenAPI valid.

## Sáu lệnh bắt buộc — output đã chạy

Chạy từ root, token nạp từ `.env` qua môi trường, API tạm `http://127.0.0.1:3200`, Postgres host 55432, Web tạm 5175 và spool directory `tmp/vision-demo`. Transcript dưới đây không chứa token. Các service tạm được dừng sau nghiệm thu; URL dev mặc định vẫn theo README.

```text
$ node scripts/src/cli.js --help
CyberGuard JavaScript automation
Usage: node scripts/src/cli.js <command> [flags]

logs:collect
logs:process
seats:sync
rules:detect
report:daily
health:check
db:backup
alerts:send
jobs:retry
scheduler:start
jobs:history

All commands support --help, --dry-run, --api=URL and --json.
Exit: 0 OK; 1 runtime failure; 2 invalid arguments/missing token; 3 locked.
exit 0

$ node scripts/src/cli.js logs:collect --from=2026-11-20 --dry-run
{"pages":1,"written":16,"skippedDuplicate":0}
exit 0

$ node scripts/src/cli.js logs:process --input=./datasets/synthetic/events.jsonl --output=./tmp/cleaned.csv
{"processed":16,"skipped":0,"failed":0}
exit 0

$ node scripts/src/cli.js seats:sync --input=./datasets/synthetic/seat-events.jsonl --dry-run
{"sent":3,"accepted":0,"duplicate":0,"stale":0,"rejected":0}
exit 0

$ node scripts/src/cli.js report:daily --date=2026-11-21 --output=./tmp/daily-report.md
{"processed":16,"failed":0,"sessions":1,"revenueVnd":"25000","simulated":true,"output":"./tmp/daily-report.md"}
exit 0

$ node scripts/src/cli.js health:check
{"checkedAt":"2026-11-22T18:17:41.778Z","results":[{"name":"api","ok":true,"latencyMs":11,"detail":"API reports ok"},{"name":"db","ok":true,"latencyMs":9,"detail":"TCP reachable; database authentication/query not checked"},{"name":"web","ok":true,"latencyMs":30,"detail":"HTTP reachable"},{"name":"vision-spool","ok":true,"latencyMs":8,"detail":"Directory exists; producer freshness not checked"}],"processed":4,"failed":0}
exit 0

```

## Giới hạn kiểm chứng

- Backup: đã kiểm thử safe `spawn` arguments/env, checksum và retention với producer giả; chưa chạy dump/restore Postgres thật. `backups` phải được cho phép rõ trong `CG_OUTPUT_ROOT`, kèm libpq PG env.
- Chưa gửi thông báo đến dịch vụ bên ngoài. Test webhook dùng localhost; mặc định outbox SIMULATED. Exactly-once ngoài process còn phụ thuộc đích hỗ trợ idempotency.
- Normalization đọc streaming nhưng giữ ID dedup; rule detection tải/sort trong RAM. 100k/64 MiB là phạm vi đã đo.
- DB health là TCP connectivity; API health kiểm tra JSON status/db; vision-spool chỉ kiểm tra directory, không xác nhận độ mới của producer. Output thực tế ghi rõ các giới hạn này.
- Fixture timestamp là tĩnh; đồng bộ thật cần camera/ROI và thời gian trong cửa sổ API. Chỉ claim parity JavaScript với fixture chung, Python Analytics ở Phase 5 chưa chạy.
- Phase 5 còn dashboard phân tích, lifecycle cảnh báo, EDA/evaluation. API tối thiểu hiện tại để worker Phase 4 chạy end-to-end không có nghĩa Phase 5 đã xong.

Thiết kế, flags, cron, test đầy đủ: [README scripts](../../../../scripts/README.md), [tài liệu học phần](../../../subjects/04-scripting-language/README.md).
