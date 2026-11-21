# Dàn ý báo cáo — Ngôn ngữ kịch bản

**Tên đề tài:** Xây dựng hệ thống kịch bản tự động hóa thu thập, xử lý và đồng bộ dữ liệu Cyber Game bằng JavaScript

- **Mở đầu:** mục tiêu, vì sao dùng script độc lập thay vì nhúng vào Backend, phạm vi
- **Chương 1 — Cơ sở lý thuyết:** JavaScript/Node.js (event loop, async/await, Promise); module ESM; fs & streams; HTTP với `fetch`; tiến trình con; lập lịch cron
- **Chương 2 — Phân tích yêu cầu:** danh sách script (F01–F12), input/output từng script, yêu cầu `--help`, `--dry-run`, exit code, retry, chống trùng
- **Chương 3 — Thiết kế:** kiến trúc CLI dispatcher + thư viện dùng chung; luồng dữ liệu collect → process → detect → post; checkpoint & dedup; lock chống chạy đè; atomic write; quản lý secret qua env
- **Chương 4 — Cài đặt:** từng script, đoạn code tiêu biểu và kỹ thuật JS minh họa (streams/readline, async iterator, `Promise.allSettled`, `AbortSignal.timeout`, `spawn` với mảng args, `node-cron`)
- **Chương 5 — Kiểm thử:** unit test (parser, rule, retry), integration với API giả lập, chạy lại không nhân đôi (TC-12), resume sau lỗi, scheduler bỏ qua job chạy đè
- **Chương 6 — Demo vận hành:** ảnh terminal các lệnh, file output mẫu, lịch sử job trên Web
- **Kết luận:** kết quả, hạn chế, hướng phát triển (hàng đợi, thông báo thật)
- **Phụ lục:** hướng dẫn sử dụng đầy đủ, `scheduler.config.json`

Ảnh cần chuẩn bị (`images/`): `script-architecture.png`, `cli-help.png`, `collect-logs.png`, `process-logs.png`, `scheduler.png`, `test-output.png`, `automation-page.png`
