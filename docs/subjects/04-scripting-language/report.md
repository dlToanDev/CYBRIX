# Báo Cáo Học Phần 4: Ngôn Ngữ Kịch Bản Ứng Dụng

**Học phần:** Ngôn ngữ kịch bản ứng dụng  
**Đề tài:** Xây dựng hệ thống kịch bản tự động hóa thu thập, xử lý và đồng bộ dữ liệu Cyber Game bằng JavaScript (CyberGuard CLI)  
**Tác giả:** Nhóm đồ án CyberGuard  
**Ngày hoàn thiện:** 2026-11-23  

---

## Mở Đầu

### 1. Đặt vấn đề & Mục tiêu đề tài
Trong một hệ thống phân tán như Cyber Game, các tác vụ định kỳ như: thu thập log sự kiện, tiền xử lý và chuẩn hóa dữ liệu lớn, quét luật phát hiện bất thường, sao lưu cơ sở dữ liệu và đồng bộ trạng thái camera không nên nhúng trực tiếp vào tiến trình API server chính. Việc nhúng các tác vụ nặng vào Backend có thể gây nghẽn Event Loop, tăng độ trễ phục vụ người dùng và làm tăng nguy cơ sập toàn bộ dịch vụ khi một tác vụ gặp sự cố bộ nhớ.

Mục tiêu đề tài là xây dựng một **hệ thống CLI kịch bản độc lập (Autonomous Scripting Engine)** bằng Node.js / JavaScript hiện đại, có khả năng vận hành tự động, chống chạy đè (lock-safe), có cơ chế phục hồi sau sự cố (crash-resilient), và đảm bảo an toàn tuyệt đối cho tài nguyên máy chủ.

### 2. Phạm vi đề tài
- Xây dựng công cụ dòng lệnh đa năng `cyberguard` quản lý tập trung 12 chức năng tự động hóa (UC-F01 → UC-F12).
- Áp dụng các kỹ thuật JavaScript nâng cao: Stream processing, Async Iterators, Atomic File System Writes, Resilient HTTP Retries với Exponential Backoff, Process Spawning an toàn (không dùng shell command), và Lập lịch Cron với Concurrency Lock.

---

## Chương 1 — Cơ Sở Lý Thuyết & Kỹ Thuật JavaScript Nâng Cao

### 1.1. Kiến Trúc Node.js & Mô Hình Đơn Luồng Bất Đồng Bộ
- Node.js vận hành dựa trên cơ chế non-blocking I/O và Event Loop (libuv). Để xử lý các tệp log dung lượng hàng gigabyte mà không làm cạn kiệt bộ nhớ RAM, kỹ thuật lập trình hướng luồng (**Node.js Streams**) là lựa chọn bắt buộc.
- Sử dụng mô đun chuẩn **ECMAScript Modules (ESM)** với cú pháp `import`/`export` hiện đại.

### 1.2. Xử Lý Luồng Dữ Liệu Lớn (Streams & Async Iterators)
- Thay vì đọc toàn bộ file log vào RAM bằng `fs.readFileSync`, hệ thống sử dụng `fs.createReadStream` kết hợp mô đun `readline/promises` và vòng lặp `for await (const line of rl)`.
- Điều này cho phép xử lý luồng dữ liệu 100,000 sự kiện liên tục với mức tiêu thụ bộ nhớ RAM bị giới hạn cố định dưới **64 MiB**.

### 1.3. Ghi Tệp Nguyên Tử (Atomic File Operations)
- Trong môi trường sản xuất, tiến trình có thể bị mất điện hoặc crash đột ngột khi đang ghi dở tệp dữ liệu.
- Kỹ thuật **Atomic Write** được triển khai: dữ liệu được ghi vào một tệp tạm thời `.tmp.<pid>.<timestamp>`, gọi `fsync` để đảm bảo dữ liệu đã xuống đĩa cứng vật lý, sau đó thực hiện lệnh đổi tên nguyên tử `fs.rename`. Nếu tiến trình gặp lỗi, tệp gốc không bao giờ bị hỏng (corruption-free).

### 1.4. Quản Lý Khóa Độc Quyền (File-Based Concurrency Lock)
- Để ngăn ngừa trường hợp 2 tiến trình cron cùng kích hoạt một tác vụ nặng gây tranh chấp tài nguyên, hệ thống cài đặt cơ chế khóa tệp `.lock` dựa trên cờ `wx` (exclusive write).
- File lock lưu giữ PID và thời gian của tiến trình sở hữu. Nếu tiến trình cũ bị "chết bất đắc kỳ tử" (stale process), cơ chế dọn dẹp lock tự động kiểm tra tính sống còn của PID qua tín hiệu `process.kill(pid, 0)` để thu hồi khóa an toàn.

---

## Chương 2 — Phân Tích Yêu Cầu & Danh Sách Script

Hệ thống CLI hỗ trợ đầy đủ 12 chức năng kịch bản chuẩn hóa:

| Mã chức năng | Lệnh CLI | Chức năng nghiệp vụ chính | Đầu vào (Input) | Đầu ra (Output) |
|---|---|---|---|---|
| **UC-F01** | `logs:collect` | Thu thập log từ API theo thời gian thực | Khoảng thời gian `--from`, `--to` | `data/raw/events.jsonl` |
| **UC-F02** | `logs:process` | Làm sạch, dedup, chuẩn hóa schema & timezone | `events.jsonl` thô | `data/processed/events.normalized.jsonl` |
| **UC-F03** | `rules:detect` | Quét luật phát hiện bất thường cục bộ | Log đã chuẩn hóa, `rules.json` | `data/anomalies/results.jsonl` |
| **UC-F04** | `rules:post` | Đẩy kết quả bất thường lên API nội bộ | Danh sách bất thường | Cảnh báo tạo trên Backend |
| **UC-F05** | `seat:sync` | Đồng bộ quan sát ghế từ Vision lên Server | File spool camera | Cập nhật sơ đồ máy |
| **UC-F06** | `scheduler` | Bộ lập lịch tự động chạy các job định kỳ | `scheduler.config.json` | Báo cáo tiến trình định kỳ |
| **UC-F07** | `backup` | Sao lưu cơ sở dữ liệu PostgreSQL an toàn | Cấu hình DB | File nén `.sql.gz` có SHA-256 |
| **UC-F08** | `health:check` | Kiểm tra sức khỏe toàn diện hệ sinh thái | HTTP endpoints, DB port | Trạng thái dịch vụ |
| **UC-F09** | `daily:report` | Tổng hợp báo cáo doanh thu & sự cố ngày | Dữ liệu phiên & cảnh báo | File Markdown báo cáo ca |
| **UC-F10** | `alerts:dispatch` | Gửi cảnh báo khẩn cấp ra webhook ngoài | Cảnh báo mức CRITICAL | Webhook HTTP payload |
| **UC-F11** | `retries:flush` | Xử lý lại các gói tin bị lỗi mạng trong spool | Hàng đợi ngoại tuyến | Đồng bộ bù vào hệ thống |
| **UC-F12** | `config:validate`| Kiểm tra tính hợp lệ của toàn bộ biến môi trường | File cấu hình `.env` | Mã thoát (Exit code 0/1) |

---

## Chương 3 — Thiết Kế Kiến Trúc CLI & Luồng Xử Lý

### 3.1. Mô Hình Dispatcher & Shared Library
Mã nguồn được cấu trúc theo mô hình phân tầng chặt chẽ:
```text
scripts/
├── src/
│   ├── cli.js                  # Entry-point dispatcher phân phối lệnh
│   ├── commands/               # Triển khai 12 module lệnh độc lập
│   └── lib/                    # Thư viện dùng chung
│       ├── http.js             # HTTP client bọc fetch, retry, timeout
│       ├── lock.js             # Cơ chế khóa file độc quyền PID
│       ├── atomic.js           # Ghi tệp nguyên tử an toàn
│       ├── redact.js           # Tự động lọc thông tin nhạy cảm
│       └── checkpoint.js       # Quản lý con trỏ phục hồi sau lỗi
└── test/                       # 48 bài kiểm thử tự động toàn diện
```

### 3.2. Cơ Chế Checkpoint & Không Nhân Đôi Dữ Liệu (Idempotency - TC-12)
- Khi tiến trình `logs:collect` kéo hàng nghìn sự kiện qua nhiều trang từ API, mỗi trang xử lý thành công sẽ cập nhật con trỏ `cursor` vào tệp checkpoint.
- Nếu mạng bị đứt ở giữa trang thứ 2, tiến trình tự động khởi động lại từ cursor của trang 1 mà không bao giờ ghi trùng lặp bất kỳ sự kiện nào.

### 3.3. Tự Động Lọc Bí Mật (Redaction Engine)
Mọi log in ra console hoặc ghi vào tệp đều đi qua hàm `redact()`:
- Tự động thay thế các khóa nhạy cảm (`password`, `token`, `secret`, `authorization`, `creditCard`) bằng chuỗi `[REDACTED]`.
- Quét và loại trừ các mẫu URI chứa thông tin đăng nhập dạng `postgres://user:pass@host`.

---

## Chương 4 — Đoạn Mã Tiêu Biểu & Kỹ Thuật Minh Họa

### 4.1. Lập Trình Luồng & Async Iterators Giới Hạn RAM
Đoạn mã đọc log dung lượng lớn trong `scripts/src/lib/jsonl.js`:
```javascript
export async function* iterateJsonl(filePath) {
  const stream = fs.createReadStream(filePath, { encoding: 'utf-8' });
  const rl = readline.createInterface({ input: stream, crlfDelay: Infinity });
  for await (const line of rl) {
    const trimmed = line.trim();
    if (trimmed) {
      yield JSON.parse(trimmed);
    }
  }
}
```

### 4.2. HTTP Retry với Exponential Backoff & AbortSignal
Xử lý các sự cố mạng chập chờn khi gọi API trong `scripts/src/lib/http.js`:
```javascript
export async function fetchWithRetry(url, options = {}, maxRetries = 3) {
  let attempt = 0;
  while (attempt <= maxRetries) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), options.timeoutMs || 5000);
      const res = await fetch(url, { ...options, signal: controller.signal });
      clearTimeout(timer);
      if (res.ok || (res.status >= 400 && res.status < 500)) return res;
    } catch (err) {
      if (attempt === maxRetries) throw err;
    }
    const backoff = Math.min(1000 * Math.pow(2, attempt), 10000);
    await new Promise((r) => setTimeout(r, backoff));
    attempt++;
  }
}
```

---

## Chương 5 — Kiểm Thử Tự Động & Đánh Giá Chất Lượng

Hệ thống kịch bản sở hữu bộ kiểm thử tự động toàn diện sử dụng trình chạy test gốc của Node.js (`node --test`):
- **Tổng số ca kiểm thử:** **48/48 tests PASS (100%)** trong thời gian 31.8 giây.
- **Các kịch bản kiểm thử nổi bật:**
  - Kiểm thử truyền dữ liệu 100,000 sự kiện liên tục trong tiến trình con bị giới hạn cứng 64 MiB heap (`--max-old-space-size=64`) thành công mỹ mãn.
  - Kiểm thử phục hồi lỗi giữa trang (TC-12): giả lập crash sau khi ghi đĩa, chạy lại bảo toàn 100% tính duy nhất của dữ liệu.
  - Kiểm thử scheduler: các job dài bị bỏ qua an toàn khi chưa hoàn thành mà không gây tràn bộ nhớ.

---

## Chương 6 — Tích Hợp Giao Diện Quản Trị & Vận Hành

- Toàn bộ lịch sử thực thi của các tác vụ kịch bản được đồng bộ tự động lên giao diện Web tại trang `Quản lý tự động hóa` (`/automation`).
- Người quản trị có thể theo dõi trực tiếp trạng thái tiến trình (RUNNING, COMPLETED, FAILED), thời lượng thực thi, số lượng bản ghi xử lý và nhật ký chẩn đoán lỗi ngay trên trình duyệt mà không cần SSH vào máy chủ.

---

## Kết Luận & Hướng Phát Triển

### 1. Kết quả đạt được
- Hệ thống CLI kịch bản vận hành bền bỉ, an toàn, độc lập hoàn toàn với tiến trình Backend chính.
- Khẳng định sức mạnh của ngôn ngữ JavaScript trong vai trò một công cụ kịch bản hệ thống mạnh mẽ không thua kém Bash hay Python.

### 2. Hướng phát triển
- Tích hợp thêm hàng đợi phân tán (Redis BullMQ) khi quy mô phòng máy mở rộng thành chuỗi hàng trăm chi nhánh.
- Hỗ trợ thêm kênh thông báo khẩn cấp qua Telegram Bot và Discord Webhook.
