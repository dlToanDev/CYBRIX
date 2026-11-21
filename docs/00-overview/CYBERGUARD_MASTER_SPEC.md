# CYBERGUARD — ĐẶC TẢ TỔNG THỂ VÀ KẾ HOẠCH TRIỂN KHAI LIÊN MÔN

> **Phiên bản:** 1.0 · **Ngôn ngữ:** Tiếng Việt · **Trạng thái:** Tài liệu yêu cầu ban đầu để AI phân tích, thiết kế và triển khai.  
> **Dự án:** CyberGuard — Hệ thống quản lý, giám sát và phân tích hoạt động Cyber Game thông minh trên nền tảng Web.  
> **Nguyên tắc:** **Một sản phẩm, một hệ thống dữ liệu, bốn hướng chuyên môn**.  
> **Phạm vi ban đầu:** Mô phỏng một cơ sở Cyber Game có 20–30 máy, 2 khu vực, 1–2 video/camera; **không tuyên bố điều khiển máy thật nếu chưa có PC Agent**.

---

## 0. HƯỚNG DẪN DÙNG TÀI LIỆU VỚI AI LẬP TRÌNH

1. Gửi file này cho AI/Codex trong thư mục dự án và sử dụng prompt điều phối riêng `CYBERGUARD_AI_PROMPT.md`.
2. AI phải **khảo sát repository trước**, không ghi đè mã có sẵn, không tự ý lựa chọn các tích hợp trả phí hay triển khai production.
3. **Bắt đầu từ phân tích và thiết kế**, tạo tài liệu `docs/`, backlog, ERD và API contract; sau đó triển khai MVP Web theo thứ tự ưu tiên.
4. Tính năng nào chưa có hạ tầng thực tế (camera, PC Agent, cổng thanh toán, email) phải có **mock/adapter trung thực**, ghi rõ `SIMULATED` hoặc `DEMO`, không trình bày là chạy thật.
5. Mỗi bước cần mã nguồn, migration nếu thay đổi dữ liệu, test, hướng dẫn chạy, bằng chứng xác thực; không chỉ xây UI tĩnh.
6. Các chi tiết chưa được chốt trong tài liệu là *giả định có thể cấu hình*, phải được ghi trong `docs/assumptions.md`; không làm gián đoạn công việc nếu có thể đưa ra giả định hợp lý.

## 1. MỤC TIÊU, BỐI CẢNH, GIỚI HẠN

### 1.1. Bài toán

Cyber Game cần quản lý khu vực/máy/ghế, tài khoản, phiên chơi, bảng giá, giao dịch, dịch vụ, doanh thu và truy vết thao tác. CyberGuard bổ sung quan sát tình trạng ghế bằng xử lý ảnh, phân tích log để phát hiện dấu hiệu bất thường, các script JavaScript phục vụ tự động hóa. Các nguồn dữ liệu được thống nhất qua Backend và cơ sở dữ liệu dùng chung.

### 1.2. Mục tiêu có thể kiểm chứng

- Nhân viên mở/kết thúc phiên và tính phí **đúng, không nhân đôi** khi có thao tác lặp.
- Chủ Cyber theo dõi sơ đồ phòng máy, trạng thái ghế, phiên chơi và doanh thu trên Web.
- AI nhận biết sự hiện diện của người tại vùng ghế trên video thử nghiệm, có trạng thái `UNKNOWN` khi thiếu tin cậy.
- Log của các thao tác nhạy cảm có thể tra cứu; pipeline dữ liệu sinh dashboard và cảnh báo có căn cứ.
- JavaScript CLI chạy độc lập: thu thập, làm sạch, đồng bộ, báo cáo, lập lịch, sao lưu/kiểm tra dịch vụ.
- Có kịch bản demo end-to-end và test cho tình huống bình thường/bất thường.

### 1.3. Những điều **không** làm trong MVP

- Không khẳng định tự khóa máy, đo trạng thái Online/Offline vật lý hay giám sát game thực tế khi **chưa** có PC Agent.
- Không dùng nhận diện khuôn mặt, suy đoán danh tính người trong ảnh hay ghi hình vô hạn.
- Không tích hợp thanh toán ngân hàng thật trong MVP; chỉ ghi nhận giao dịch tiền mặt/thanh toán thử nghiệm có xác nhận.
- Không tự kết luận có gian lận chỉ từ cảnh báo; phải có bước con người xác minh.
- Không huấn luyện AI nặng hoặc xây microservice phân tán phức tạp khi dữ liệu demo nhỏ.
- Không lưu mật khẩu thô, token thô, số thẻ hay bí mật trong log.

## 2. PHẠM VI 4 HỌC PHẦN

| Học phần | Tên đề tài đề xuất | Trọng tâm chuyên môn | Sản phẩm bảo vệ độc lập |
|---|---|---|---|
| Phát triển phần mềm Web an toàn | Phát triển hệ thống quản lý Cyber Game an toàn và bảo mật trên nền tảng Web | Nghiệp vụ Web, auth, RBAC, giao dịch, secure API, audit | Web + API + ERD + kiểm thử bảo mật |
| Xử lý ảnh | Hệ thống tự động giám sát và quản lý trạng thái ghế ngồi tại Cyber Game bằng xử lý ảnh | Camera/video, ROI ghế, phát hiện người, lọc nhiễu, đánh giá | Demo video + pipeline Python/OpenCV/YOLO + metric |
| Phân tích và trực quan hóa dữ liệu | Phân tích và trực quan hóa dữ liệu Log phần mềm quản lý Cyber Game nhằm phát hiện hành vi gian lận và sự cố bảo mật | Log dataset, ETL, EDA, rule/anomaly, dashboard, metric | Notebook/báo cáo + dashboard + case study |
| Ngôn ngữ kịch bản | Xây dựng hệ thống kịch bản tự động hóa thu thập, xử lý và đồng bộ dữ liệu Cyber Game bằng JavaScript | Node.js CLI, fs/streams, HTTP, cron, retry, CSV/JSON | Bộ script CLI + scheduler + test + tài liệu sử dụng |

> **Phân tách:** Backend API xử lý nghiệp vụ trực tuyến; script Node.js là chương trình chạy độc lập/theo lịch; Python Image Processing nhận diện; Python Analytics xử lý dữ liệu và thuật toán. Không gọi một đoạn code nghiệp vụ Backend là bài tập script chỉ vì cùng sử dụng JavaScript.

## 3. ACTOR VÀ PHÂN QUYỀN

| Actor | Diễn giải | Hành động chính |
|---|---|---|
| Admin (Chủ/Quản trị viên) | Quản lý cơ sở | Quản lý nhân viên, vai trò, bảng giá, máy, camera, doanh thu, bảo mật, cảnh báo |
| Staff (Nhân viên) | Vận hành quầy | Mở/đóng phiên, quản lý khách, nạp tiền, bán dịch vụ, xem trạng thái ghế, xử lý cảnh báo vận hành |
| Customer (Khách hàng) | Người dùng cuối | Đăng nhập và xem **dữ liệu của chính mình**; không truy cập thông tin người khác |
| Camera AI Service | Dịch vụ được cấp token riêng | Gửi quan sát ghế; không được sửa phiên/giao dịch |
| Analytics Service | Dịch vụ xử lý log | Nhận dataset được cấp quyền và ghi kết quả phân tích, không thay đổi số dư |
| Automation Worker | Các script chạy có tài khoản dịch vụ | Thu thập, chuẩn hóa, đồng bộ theo API, báo cáo, kiểm tra dịch vụ |
| PC Agent (P2) | Tác nhân tùy chọn cài trên máy trạm | Báo heartbeat, trạng thái vật lý, nhận lệnh được xác thực |

**Ma trận quyền chính** (chi tiết kiểm tra trên từng endpoint, không chỉ ẩn nút UI):

| Tác vụ | Admin | Staff | Customer | Service |
|---|:---:|:---:|:---:|:---:|
| Xem sơ đồ máy/phiên | ✓ | ✓ | Chỉ thông tin cá nhân nếu cho phép | AI chỉ ghế; Analytics đọc dữ liệu đã cấp |
| Mở/kết thúc phiên | ✓ | ✓ | — | — |
| Sửa bảng giá, cấu hình camera | ✓ | — | — | — |
| Nạp tiền/tạo đơn | ✓ | ✓ | — | — |
| Hoàn tiền, điều chỉnh số dư | ✓ | — | — | — |
| Xem dashboard bảo mật và audit log | ✓ | — | — | Analytics xử lý theo scope |
| Xem và xử lý cảnh báo vận hành ghế | ✓ | ✓ | — | Worker được tạo sự kiện |
| Xem/sửa hồ sơ cá nhân | ✓ | Staff theo nghiệp vụ | Chính mình | — |

## 4. USE CASE CATALOG — 78 CHỨC NĂNG

**P0:** bắt buộc MVP. **P1:** nên có sau MVP. **P2:** mở rộng.  
Lưu ý: danh mục bao gồm cả **Use Case người dùng** và **tác vụ hệ thống**; khi vẽ Use Case UML, đưa các hành động có Actor tương tác rõ ràng vào sơ đồ, trình bày bước kỹ thuật nội bộ bằng Activity/Sequence Diagram.

### A. Tài khoản & Web Security (11)

| ID | Chức năng | Actor chính | P |
|---|---|---|---|
| UC-A01 | Đăng nhập hệ thống | Admin/Staff/Customer | P0 |
| UC-A02 | Đăng xuất hệ thống | Người dùng | P0 |
| UC-A03 | Đổi mật khẩu | Người dùng | P0 |
| UC-A04 | Quản lý tài khoản nhân viên | Admin | P0 |
| UC-A05 | Quản lý vai trò và phân quyền RBAC | Admin | P0 |
| UC-A06 | Khóa/mở tài khoản | Admin | P0 |
| UC-A07 | Ghi audit log cho thao tác nhạy cảm | Backend | P0 |
| UC-A08 | Tra cứu lịch sử đăng nhập/thao tác | Admin | P1 |
| UC-A09 | Khôi phục mật khẩu | Người dùng | P1 |
| UC-A10 | Cấu hình chính sách phiên/bảo mật | Admin | P1 |
| UC-A11 | 2FA cho Admin | Admin | P2 |

### B. Khu vực, máy, ghế & phiên sử dụng (16)

| ID | Chức năng | Actor chính | P |
|---|---|---|---|
| UC-B01 | Quản lý khu vực phòng máy | Admin | P0 |
| UC-B02 | Quản lý hồ sơ máy | Admin | P0 |
| UC-B03 | Gán máy ↔ ghế | Admin | P0 |
| UC-B04 | Xem sơ đồ phòng máy | Admin/Staff | P0 |
| UC-B05 | Theo dõi trạng thái phiên theo máy | Admin/Staff | P0 |
| UC-B06 | Cấu hình bảng giá | Admin | P0 |
| UC-B07 | Mở phiên chơi | Admin/Staff | P0 |
| UC-B08 | Kết thúc phiên chơi | Admin/Staff | P0 |
| UC-B09 | Tính phí thời gian sử dụng | Backend | P0 |
| UC-B10 | Đánh dấu máy bảo trì | Admin/Staff | P0 |
| UC-B11 | Chuyển máy giữa phiên | Staff | P1 |
| UC-B12 | Tạm dừng/tiếp tục phiên | Staff | P1 |
| UC-B13 | Xem lịch sử máy | Admin/Staff | P1 |
| UC-B14 | Đặt trước/giữ chỗ | Staff/Customer | P2 |
| UC-B15 | Theo dõi Online/Offline qua Agent thật | PC Agent | P2 |
| UC-B16 | Khóa/mở máy vật lý qua Agent thật | PC Agent/Staff | P2 |

### C. Khách, ví, giao dịch & dịch vụ (13)

| ID | Chức năng | Actor chính | P |
|---|---|---|---|
| UC-C01 | Quản lý hồ sơ khách | Staff/Admin | P0 |
| UC-C02 | Tìm khách hàng | Staff/Admin | P0 |
| UC-C03 | Nạp tiền khách hàng | Staff/Admin | P0 |
| UC-C04 | Trừ tiền sử dụng máy | Backend | P0 |
| UC-C05 | Ghi thanh toán và lịch sử giao dịch | Staff/Backend | P0 |
| UC-C06 | Tra cứu số dư/lịch sử theo quyền | Customer/Staff/Admin | P1 |
| UC-C07 | Quản lý sản phẩm/dịch vụ | Admin | P1 |
| UC-C08 | Tạo đơn đồ ăn/uống | Staff | P1 |
| UC-C09 | Xử lý đơn hàng | Staff | P1 |
| UC-C10 | Hoàn tiền/điều chỉnh có phê duyệt | Admin | P1 |
| UC-C11 | Báo cáo doanh thu & đối soát ca | Admin | P1 |
| UC-C12 | Gói giờ/ưu đãi | Admin | P2 |
| UC-C13 | Quản lý tồn kho | Staff/Admin | P2 |

### D. Giám sát ghế bằng xử lý ảnh (13)

| ID | Chức năng | Actor chính | P |
|---|---|---|---|
| UC-D01 | Khai báo camera/video | Admin | P0 |
| UC-D02 | Gán vùng ROI cho từng ghế | Admin | P0 |
| UC-D03 | Tiếp nhận khung hình | Camera AI | P0 |
| UC-D04 | Phát hiện người | Camera AI | P0 |
| UC-D05 | Suy ra ghế trống/có người/chưa rõ | Camera AI | P0 |
| UC-D06 | Gửi quan sát ghế tới API | Camera AI | P0 |
| UC-D07 | Hiển thị quan sát trên sơ đồ | Staff/Admin | P0 |
| UC-D08 | So khớp ghế với phiên chơi | Backend | P0 |
| UC-D09 | Lọc nhiễu, ổn định trạng thái | Camera AI | P1 |
| UC-D10 | Xử lý mất camera/ảnh lỗi | Camera AI | P1 |
| UC-D11 | Đánh giá Precision/Recall/F1, FPS | Nhóm phát triển | P1 |
| UC-D12 | Lưu ảnh minh chứng có kiểm soát | Backend | P2 |
| UC-D13 | Giám sát nhiều camera | Camera AI | P2 |

### E. Phân tích dữ liệu và cảnh báo (13)

| ID | Chức năng | Actor chính | P |
|---|---|---|---|
| UC-E01 | Nhận log cho phân tích | Analytics | P0 |
| UC-E02 | Chuẩn hóa, kiểm tra chất lượng dữ liệu | Analytics | P0 |
| UC-E03 | Dashboard bảo mật tổng quan | Admin | P0 |
| UC-E04 | Phân tích đăng nhập thất bại | Analytics | P0 |
| UC-E05 | Phân tích truy cập trái quyền/API | Analytics | P0 |
| UC-E06 | Phát hiện chỉnh sửa quyền/bảng giá bất thường | Analytics | P0 |
| UC-E07 | Phân tích lệch giữa camera và phiên chơi | Analytics | P0 |
| UC-E08 | Xem, điều tra và đóng cảnh báo | Admin | P0 |
| UC-E09 | Phân tích hoàn tiền/điều chỉnh số dư | Analytics | P1 |
| UC-E10 | Xu hướng sử dụng máy | Analytics | P1 |
| UC-E11 | Xu hướng doanh thu theo thời gian/khu vực | Analytics | P1 |
| UC-E12 | Lọc và xuất báo cáo log | Admin | P1 |
| UC-E13 | ML bất thường nếu có dữ liệu phù hợp | Analytics | P2 |

### F. JavaScript/Node.js scripting (12)

| ID | Chức năng | Script gợi ý | P |
|---|---|---|---|
| UC-F01 | Thu thập log | `collect-logs.js` | P0 |
| UC-F02 | Đọc/lọc/chuyển JSON-CSV | `process-logs.js` | P0 |
| UC-F03 | Đồng bộ trạng thái ghế qua API | `sync-seats.js` | P0 |
| UC-F04 | Lập lịch tác vụ | `scheduler.js` | P0 |
| UC-F05 | Kiểm tra quy tắc cảnh báo | `detect-rules.js` | P0 |
| UC-F06 | CLI hỗ trợ tham số | `cli.js` | P0 |
| UC-F07 | Tổng hợp báo cáo định kỳ | `generate-report.js` | P1 |
| UC-F08 | Sao lưu PostgreSQL an toàn | `backup-database.js` | P1 |
| UC-F09 | Health check API/dịch vụ | `check-status.js` | P1 |
| UC-F10 | Gửi thông báo cảnh báo | `send-alerts.js` | P1 |
| UC-F11 | Retry/idempotency cho tác vụ | `retry-jobs.js` | P1 |
| UC-F12 | Lưu lịch sử tác vụ | `job-history.js` | P1 |

**Tổng:** 11 + 16 + 13 + 13 + 13 + 12 = **78** mục. Không mặc định mục nào cũng cần một endpoint hoặc một hình elip UML riêng.

## 5. ĐẶC TẢ LUỒNG NGHIỆP VỤ CHÍNH

### UC-B07 — Mở phiên chơi

- **Actor:** Staff/Admin; **điều kiện:** đã đăng nhập, máy đang khả dụng, không có phiên `ACTIVE/PAUSED` trên máy.
- **Bắt đầu:** Nhân viên chọn máy trên sơ đồ, chọn khách (hoặc khách vãng lai được phép), xác nhận bảng giá.
- **Luồng chuẩn:** Kiểm tra phân quyền → khóa logic/transaction cho máy → kiểm tra phiên đang tồn tại → lấy giá đang hiệu lực → tạo phiên `ACTIVE` cùng snapshot bảng giá/thời điểm → ghi audit/event → trả `session_id` và cập nhật UI.
- **Ngoại lệ:** Máy bảo trì; đã có phiên; bảng giá không hợp lệ; yêu cầu lặp; mất kết nối.
- **Hậu điều kiện:** Tối đa một phiên chưa kết thúc trên máy, không ghi trùng do hai nhân viên thao tác đồng thời.

### UC-B08/B09 — Kết thúc phiên, tính phí, đối soát

- **Actor:** Staff/Admin; **điều kiện:** phiên `ACTIVE/PAUSED` hợp lệ.
- **Quy tắc MVP:** Đơn giá VND/giờ; tính theo thời gian hiệu lực, trừ thời gian tạm dừng nếu UC-B12 bật; tính bằng số nguyên VND theo `ceil(active_seconds × rate_per_hour / 3600)`; lưu **snapshot** đơn giá trên phiên.
- **MVP lựa chọn vận hành:** Hỗ trợ **trả sau** và **trừ ví nếu đủ tiền** tại lúc kết thúc; nếu không đủ, ghi `payment_status=PENDING` và số tiền phải thu, **không cho số dư âm**. Tiền mặt được nhân viên xác nhận đã thu, không coi nút nhấn là giao dịch ngân hàng thật.
- **Luồng:** Tải phiên với khóa transaction → tính thời lượng/giá → xác nhận lựa chọn thanh toán → ghi hóa đơn/giao dịch/sổ ví bằng DB transaction → kết thúc phiên → phát audit log và cập nhật dashboard.
- **Ngoại lệ:** Hai yêu cầu kết thúc đồng thời → chỉ một lần thanh toán; lỗi DB → rollback; không đủ tiền → chưa thanh toán; đã kết thúc → trả kết quả cũ, không trừ lại.
- **Ví dụ:** 90 phút × 10.000 VND/giờ = 15.000 VND (không tạm dừng).

### UC-C03 — Nạp tiền ví

- Nhân viên xác thực khách, nhập số tiền nguyên dương và phương thức thanh toán.
- **Chỉ ghi `CONFIRMED` sau khi đã xác nhận thực nhận tiền** trong môi trường demo.
- Tạo bản ghi `wallet_transactions` và cập nhật số dư **cùng một DB transaction**; mỗi yêu cầu có `idempotency_key` duy nhất.
- Audit actor, thời gian và kết quả, không xóa lịch sử giao dịch; điều chỉnh phải là giao dịch bù trừ.

### UC-D03→D08 — Quan sát ghế và so sánh phiên

- Khung hình → detect người → ánh xạ theo ROI ghế → làm mượt theo thời gian → tạo quan sát `{seat_id, occupancy, confidence, observed_at, camera_id}` → gửi Backend.
- Backend xác thực nguồn, kiểm tra `seat_id↔camera`, thời gian và sự kiện cũ, lưu quan sát.
- `OCCUPIED` + không có phiên liên quan: tạo sự kiện `SEAT_OCCUPIED_NO_SESSION` **sau ngưỡng cấu hình**, mặc định thử nghiệm 180 giây.
- `EMPTY` + có phiên: sự kiện `SEAT_EMPTY_WITH_SESSION` chỉ để tham khảo, **không tự đóng phiên**.
- Camera quá hạn/lỗi: `UNKNOWN` và event về tình trạng camera; không gọi ghế `EMPTY` do mất video.
- Không thu thập nhận diện khuôn mặt/danh tính.

### UC-E04/E05/E06 — Phát hiện bất thường dựa trên log

- Thu thập log có cấu trúc, khóa/timestamp UTC, không lưu bí mật.
- Rule mẫu cấu hình: >=5 lần đăng nhập thất bại trong 5 phút (theo tài khoản/IP, có giảm nhiễu); >=3 yêu cầu API bị từ chối trong 1 phút trên cùng actor; sửa quyền/bảng giá ngoài giờ quy định; lặp lại thao tác hoàn tiền.
- Tạo `anomaly_results` với bằng chứng, logic rule/phiên bản và `confidence` nếu có; tạo `security_alerts` có lifecycle.
- Cảnh báo là dấu hiệu **cần kiểm tra**, không là kết luận gian lận.

### UC-E08 — Xác minh cảnh báo

- Admin mở danh sách `OPEN`, lọc thời gian/mức độ/loại; xem chi tiết log và liên kết entity; cập nhật `INVESTIGATING` → `RESOLVED`/`FALSE_POSITIVE`, ghi chú/kết quả và người xử lý.
- Không cho Staff đóng cảnh báo bảo mật. Log hành động xử lý cảnh báo.

### UC-F01/F02/F04/F06 — CLI JavaScript

- CLI có `--help`, `--dry-run`, `--from`, `--to`, `--output`, `--format` tùy script.
- Đọc data từ API/file; phân tích/chuẩn hóa; ghi dữ liệu đã chuẩn hóa theo schema; lưu `checkpoint` để chạy tiếp, loại trùng theo event id; báo `processed/skipped/failed`.
- Khi lỗi: exit code != 0, ghi log an toàn, không xóa dữ liệu nguồn. Lập lịch trong `scheduler.js` với mutex/lock chống chạy đè.
- Tạo test bằng sample fixtures và output mong đợi.

### UC-B11 (P1) — Chuyển máy khi đang chơi

- Staff chọn phiên đang hoạt động và máy đích rảnh; xác nhận.
- Trong một transaction, khóa cả hai máy theo thứ tự xác định để tránh deadlock, chuyển phiên/ghi `session_station_history`, cập nhật nguồn/đích.
- Nếu chuyển giữa khu vực khác giá, **không tự thay giá quá khứ**; chọn chính sách tính phí phân đoạn (P1) được xác nhận trước khi kích hoạt.

### UC-B12 (P1) — Tạm dừng/tiếp tục

- Staff tạm dừng phiên hợp lệ; lưu `paused_at`, cộng `total_paused_seconds` khi tiếp tục; kiểm thử thao tác lặp; không cho tạm dừng sau khi đóng.

### UC-C10 (P1) — Hoàn tiền

- Chỉ Admin với quyền cụ thể; nhập lý do, liên kết giao dịch gốc; thao tác bù trừ thay vì sửa/xóa bản ghi; giới hạn và cảnh báo hoàn tiền hàng loạt.

## 6. QUY TẮC NGHIỆP VỤ & TRẠNG THÁI

1. `seat_occupancy`: `EMPTY | OCCUPIED | UNKNOWN` là trạng thái từ camera.
2. `gaming_session.status`: `ACTIVE | PAUSED | ENDED | CANCELLED` là trạng thái nghiệp vụ.
3. `station.maintenance_status`: `NORMAL | MAINTENANCE`; máy không tự có trạng thái Online thật khi chưa cài Agent.
4. Nếu dùng Agent P2, `agent_status`: `ONLINE | OFFLINE | UNKNOWN` độc lập với phiên chơi.
5. `security_alert.status`: `OPEN | INVESTIGATING | RESOLVED | FALSE_POSITIVE`.
6. `payment.status`: `PENDING | CONFIRMED | FAILED | REFUNDED` tùy nghiệp vụ.
7. Một máy không có hơn một phiên `ACTIVE/PAUSED` tại cùng thời điểm (DB unique partial index hoặc transaction lock).
8. Đơn giá được lưu dưới dạng số nguyên VND; tiền và số dư tuyệt đối không dùng float cho giao dịch.
9. Bảng giá sửa hôm nay **không** sửa ngược chi phí phiên trước; snapshot vào phiên.
10. Transaction nạp/trừ/hoàn được lưu bất biến (append-only), điều chỉnh qua bản ghi bù.
11. Yêu cầu tạo/thanh toán giao dịch hỗ trợ `Idempotency-Key`.
12. Cùng một trạng thái ghế lặp lại không tạo vô hạn cảnh báo; có cooldown/dedup.
13. Mọi timestamp nội bộ lưu UTC ISO 8601, hiển thị theo múi giờ cơ sở; mặc định giao diện `Asia/Ho_Chi_Minh` (có thể cấu hình).
14. Khách chỉ nhìn thấy dữ liệu của chính họ; dùng object-level authorization.
15. Script không có quyền sửa bảng giá, số dư trực tiếp nếu không được cấp; dùng API/service scope.
16. Không lưu ảnh khuôn mặt như một tính năng nhận dạng; lưu video/khung hình tối thiểu khi demo, xóa sau thời hạn cấu hình.
17. Trường hợp `UNKNOWN` từ AI không được suy thành ghế trống.
18. Gián đoạn các worker không làm mất tính nhất quán của nghiệp vụ thanh toán Web.
19. Nên thiết lập health/liveness checks, retry an toàn, và giám sát hàng đợi/tác vụ.
20. Event logs cần `event_id`, `occurred_at`, `actor_id?`, `target_id?`, `event_type`, `request_id`, `metadata` được lọc bí mật.

## 7. KIẾN TRÚC & DÒNG DỮ LIỆU

### 7.1. Kiến trúc đề xuất

- **Web:** React + TypeScript + Tailwind CSS; thiết kế responsive cho admin/staff; khách có thể dùng portal đơn giản.
- **API:** NestJS + TypeScript, REST, WebSocket/SSE cho cập nhật sơ đồ và cảnh báo; validation + RBAC.
- **Database:** PostgreSQL; Prisma **hoặc** TypeORM (chọn một và ghi rõ lý do).
- **Image Service:** Python + OpenCV + mô hình YOLO phát hiện người; có offline file video mode.
- **Analytics:** Python + Pandas/Scikit-learn (ML P2), xử lý dataset, xuất metric/kết quả qua API hoặc file versioned.
- **Automation:** JavaScript (Node.js, không bắt buộc TypeScript) dùng `fs`, `fetch`, `node-cron`, CLI.
- **Runtime dev:** Docker Compose cho PostgreSQL/API; frontend/hệ Python có thể chạy ngoài container nếu phù hợp thiết bị GPU/CPU.

```mermaid
flowchart LR
    Admin[Admin/Staff/Customer] --> Web[React Web]
    Web --> API[NestJS API]
    API <--> DB[(PostgreSQL)]
    Video[Camera/Video] --> Image[Python Image Service]
    Image -->|seat observations - service auth| API
    Worker[Node.js Scripts] -->|service API| API
    Worker -->|normalized logs| Data[(Analysis Dataset)]
    API -->|structured events| Worker
    Data --> Analytics[Python Analytics]
    Analytics -->|anomaly results| API
    API -->|WebSocket/SSE| Web
```

### 7.2. Đề xuất repository monorepo

```text
CyberGuard/
├── apps/
│   ├── web/                         # React + TypeScript
│   └── api/                         # NestJS + TypeScript
├── services/
│   ├── image-processing/            # Python, OpenCV, detection, ROI config
│   └── data-analytics/              # Python, ETL, EDA, detection, notebooks
├── scripts/                         # JS Node.js thuần: bài môn kịch bản
│   ├── src/
│   │   ├── cli.js
│   │   ├── collect-logs.js
│   │   ├── process-logs.js
│   │   ├── sync-seats.js
│   │   ├── detect-rules.js
│   │   ├── generate-report.js
│   │   ├── backup-database.js
│   │   ├── check-status.js
│   │   └── scheduler.js
│   ├── test/
│   └── package.json
├── packages/
│   ├── shared-contracts/            # OpenAPI/types/schemas
│   └── ui/                          # optional shared UI
├── database/
│   ├── seeds/
│   └── fixtures/
├── datasets/
│   ├── synthetic/
│   └── samples/                     # không commit ảnh/video riêng tư
├── docs/
│   ├── 00-overview/
│   ├── 01-web-security/
│   ├── 02-image-processing/
│   ├── 03-data-analytics/
│   ├── 04-scripting-language/
│   ├── api/
│   ├── diagrams/
│   ├── assumptions.md
│   └── implementation-plan.md
├── infra/
├── docker-compose.yml
├── .env.example
├── README.md
└── package.json
```

### 7.3. Quy tắc tích hợp

- API là nguồn quản lý trạng thái nghiệp vụ; AI và script **không** được trực tiếp chỉnh sửa phiên/tiền.
- Các service gửi event có schema version, `event_id` và khóa dịch vụ; backend xác thực origin + dedup.
- Dữ liệu phục vụ Analytics có thể xuất sang file/dataset riêng, không thực hiện phân tích nặng ngay trong request thanh toán.
- Bảo mật không dựa vào một `role` truyền từ frontend; backend xác định role từ phiên người dùng đã xác thực.

## 8. ĐỀ XUẤT ERD VÀ DATABASE

### 8.1. Entity chính

| Bảng | Trường quan trọng | Ràng buộc & liên kết |
|---|---|---|
| `users` | id, username, email?, password_hash, role_id, status, created_at | unique username/email; không lưu password thuần |
| `roles`/`permissions`/`role_permissions` | id, code, name | RBAC có quyền mức endpoint/đối tượng |
| `customers` | id, user_id?, display_name, phone?, created_at | một khách có hoặc không có portal account |
| `zones` | id, name, code | unique code |
| `stations` | id, zone_id, code, name, maintenance_status | unique code; không suy ra online vật lý |
| `seats` | id, station_id?, code, zone_id | one-to-one station nếu mô hình 1 máy 1 ghế |
| `pricing_rules` | id, zone_id?, price_per_hour_vnd, starts_at, ends_at? | integer VND, quy tắc hiệu lực |
| `gaming_sessions` | id, customer_id?, station_id, started_at, ended_at?, status, price_snapshot_vnd, active_seconds, total_amount_vnd, payment_status | constraint một phiên hoạt động/máy |
| `session_station_history` (P1) | id, session_id, station_id, entered_at, left_at? | phục vụ chuyển máy |
| `wallet_accounts` | id, customer_id, balance_vnd, version | balance >= 0, cập nhật giao dịch an toàn |
| `wallet_transactions` | id, wallet_id, type, amount_vnd, balance_after_vnd, reference_id, idempotency_key, actor_id | append-only, unique idempotency |
| `payments` | id, session_id?, method, amount_vnd, status, confirmed_by?, confirmed_at? | thanh toán thực tế/giả lập phải phân biệt |
| `products`, `orders`, `order_items` (P1) | id, price_vnd, qty, order_status | giá snapshot trên order item |
| `cameras` | id, name, source_type, source_ref, status | thông tin nhạy cảm nguồn camera lưu an toàn |
| `camera_seat_regions` | id, camera_id, seat_id, polygon_json | ROI ràng buộc với camera/ghế |
| `seat_observations` | id, event_id, camera_id, seat_id, occupancy, confidence, observed_at | event_id unique; lưu lịch sử nhận diện |
| `seat_current_states` | seat_id, occupancy, last_observed_at, confidence | cache/read model trạng thái cuối |
| `system_events` | id, event_type, severity, actor_id?, entity_type?, entity_id?, request_id, occurred_at, metadata_json | audit/security logs cấu trúc |
| `audit_logs` | id, actor_id, action, entity, before_redacted?, after_redacted?, occurred_at | không cho sửa/xóa tùy tiện |
| `anomaly_results` | id, rule_id, source_event_ids, score?, detected_at, evidence_json | nguồn chứng cứ truy vết |
| `security_alerts` | id, anomaly_id?, type, severity, status, assigned_to?, resolution_note?, resolved_at? | lifecycle rõ ràng |
| `script_runs` | id, script_name, run_key, started_at, finished_at?, status, processed_count, error_summary? | job history, unique run key phù hợp |

### 8.2. Quan hệ chính

```mermaid
erDiagram
    ROLES ||--o{ USERS : assigns
    CUSTOMERS ||--o{ GAMING_SESSIONS : uses
    ZONES ||--o{ STATIONS : contains
    STATIONS ||--o| SEATS : maps
    STATIONS ||--o{ GAMING_SESSIONS : hosts
    CUSTOMERS ||--o| WALLET_ACCOUNTS : owns
    WALLET_ACCOUNTS ||--o{ WALLET_TRANSACTIONS : records
    GAMING_SESSIONS ||--o{ PAYMENTS : settles
    CAMERAS ||--o{ CAMERA_SEAT_REGIONS : defines
    SEATS ||--o{ CAMERA_SEAT_REGIONS : observed_by
    SEATS ||--o{ SEAT_OBSERVATIONS : observed_as
    ANOMALY_RESULTS ||--o{ SECURITY_ALERTS : triggers
```

### 8.3. Seed/demo data

- 2 `zones`: Gaming thường, VIP; tổng 24 máy/24 ghế.
- 1 Admin, 2 Staff, 15–30 khách **giả lập**.
- 2 bảng giá mẫu: 10.000 và 15.000 VND/giờ (dữ liệu demo, không phải giá thị trường).
- 1–2 camera/video demo, ROI map cho một số ghế; nếu thiếu footage, phát sự kiện giả lập có nhãn `SIMULATED`.
- 200–1.000 log synthetic đủ loại, gồm đăng nhập thất bại, thao tác bị từ chối, thay đổi giá, phiên chơi, giao dịch, quan sát camera.

## 9. API CONTRACT GỢI Ý

> AI phải tạo OpenAPI/Swagger thực tế và DTO validation khi implement. Dưới đây là **định hướng**, không phải cam kết mọi route cần làm ngay.

| Method | Path | Actor/quyền | Ý nghĩa |
|---|---|---|---|
| POST | `/api/v1/auth/login` | Public | Đăng nhập, rate limit |
| POST | `/api/v1/auth/logout` | Authenticated | Kết thúc phiên |
| GET | `/api/v1/auth/me` | Authenticated | Dữ liệu user hiện tại |
| GET/POST | `/api/v1/zones` | Staff read/Admin write | Khu vực |
| GET/POST | `/api/v1/stations` | Staff read/Admin write | Máy |
| GET/PATCH | `/api/v1/stations/:id` | Staff read/Admin write | Chi tiết/cập nhật máy |
| GET | `/api/v1/floor-plan` | Staff/Admin | Sơ đồ và trạng thái |
| GET/POST | `/api/v1/pricing-rules` | Admin write | Bảng giá |
| POST | `/api/v1/gaming-sessions` | Staff/Admin | Mở phiên |
| GET | `/api/v1/gaming-sessions` | Staff/Admin | Danh sách phiên |
| POST | `/api/v1/gaming-sessions/:id/end` | Staff/Admin | Kết thúc, tính phí |
| GET/POST | `/api/v1/customers` | Staff/Admin | Khách hàng |
| POST | `/api/v1/wallets/:customerId/top-ups` | Staff/Admin | Nạp tiền |
| GET | `/api/v1/transactions` | Scoped | Lịch sử giao dịch |
| GET/POST | `/api/v1/cameras` | Admin | Camera |
| GET/POST | `/api/v1/camera-seat-regions` | Admin | ROI |
| POST | `/api/v1/internal/seat-observations` | Camera service | Nhận quan sát |
| GET | `/api/v1/seat-states` | Staff/Admin | Trạng thái ghế |
| GET | `/api/v1/events` | Admin hoặc service scope | Event/log |
| POST | `/api/v1/internal/anomalies` | Analytics service | Gửi kết quả phân tích |
| GET | `/api/v1/analytics/overview` | Admin | Dashboard |
| GET/PATCH | `/api/v1/security-alerts` | Admin | Cảnh báo |
| GET | `/api/v1/automation/runs` | Admin | Lịch sử job |
| GET | `/api/v1/health` | Monitoring | Health không lộ secret |

### 9.1. Ví dụ event quan sát ghế

```json
{
  "schema_version": "1.0",
  "event_id": "demo-seat-obs-0001",
  "camera_id": "cam-a",
  "seat_id": "seat-08",
  "occupancy": "OCCUPIED",
  "confidence": 0.93,
  "observed_at": "2026-11-22T03:00:00Z",
  "source": "VIDEO_DEMO"
}
```

**Quy tắc API:** Dùng 401 cho thiếu xác thực, 403 cho thiếu quyền, 404 khi resource không truy cập được, 409 khi xung đột phiên, 422/400 khi input không hợp lệ. Không trả stack trace hoặc secret về client. Dùng pagination, filter, time window và request ID; validate mọi body/query/path.

## 10. GIAO DIỆN/UX CHO SẢN PHẨM THẬT

**Hướng thiết kế:** Dashboard Cyber Game hiện đại, chuyên nghiệp, dễ đọc; giao diện tiếng Việt. Dark mode trung tính hoặc light mode sáng; hệ thống màu trạng thái nhất quán, không lạm dụng màu đỏ. Dữ liệu demo phải gắn nhãn.

### 10.1. Danh sách trang

| Trang | Nội dung | P |
|---|---|---|
| `/login` | Login, validation, lỗi đăng nhập an toàn | P0 |
| `/dashboard` | Số máy, phiên active, doanh thu demo, cảnh báo cần xử lý | P0 |
| `/floor` | Sơ đồ 2 khu vực, card máy/ghế, filter và actions | P0 |
| `/sessions` | Danh sách phiên, mở/đóng phiên, lịch sử | P0 |
| `/customers` | Danh sách/tìm khách, tạo khách, nạp tiền | P0 |
| `/stations` | Quản lý máy, bảo trì, gán ghế | P0 |
| `/pricing` | Bảng giá và lịch hiệu lực | P0 |
| `/users` | Staff accounts, roles, lock account | P0 |
| `/cameras` | Nguồn camera/video, ROI, tình trạng hoạt động | P0 |
| `/security` | Log, rule, alerts, điều tra | P0 |
| `/analytics` | Biểu đồ phân tích log và hoạt động | P0 |
| `/transactions` | Giao dịch nạp/trừ và đối soát | P1 |
| `/products`, `/orders` | Dịch vụ đồ ăn/uống | P1 |
| `/automation` | Danh sách job và log chạy script | P1 |
| `/settings` | Policy, cấu hình cơ sở | P1 |
| `/my-account` | Customer self-service | P1 |

### 10.2. Yêu cầu trải nghiệm

- Sidebar điều hướng nhóm chức năng, top bar thời gian và user menu.
- Trên Floor: phân biệt **phiên chơi** và **quan sát ghế** bằng hai nhãn riêng; không nhập làm một biểu tượng.
- Mỗi chức năng có loading/empty/error/success states, confirm cho hành động tài chính; toast + log/audit phù hợp.
- Search/sort/filter/pagination cho danh sách; modal/drawer có form validation; responsive tối thiểu desktop 1366 px và tablet.
- Tuân thủ cơ bản WCAG: contrast, keyboard, focus, aria labels, không chỉ biểu thị trạng thái bằng màu.
- Không dùng nút giả, chart mock không liên kết dữ liệu hoặc ảnh stock như bằng chứng chức năng. Seed demo minh bạch.

### 10.3. Ví dụ bố cục sơ đồ phòng máy

```text
┌───────────────────────────────────────────────────────────────────┐
│ CyberGuard     Dashboard  Sơ đồ máy  Khách  Analytics  Security │
├───────────────────────────────────────────────────────────────────┤
│ Tổng 24 máy  | Đang có phiên: 12 | Bảo trì: 2 | Alerts mở: 3    │
├───────────────────────────────────────────────────────────────────┤
│ Bộ lọc: [Tất cả khu vực v] [Trạng thái phiên v] [Ghế v]        │
│ Khu vực THƯỜNG                                                  │
│ [PC-01] [PC-02] [PC-03] [PC-04] [PC-05] [PC-06]                 │
│ [Có phiên / Có người] [Không phiên / Trống] ...                 │
│ Khu vực VIP                                                     │
│ [PC-21] [PC-22] [PC-23] [PC-24]                                 │
│                                                                   │
│ Chi tiết máy: PC-08 | Phiên: Không có | Ghế: Có người           │
│ → Sự kiện: Cần nhân viên kiểm tra (không tự kết luận gian lận)   │
└───────────────────────────────────────────────────────────────────┘
```

## 11. BẢO MẬT WEB — NỘI DUNG HỌC PHẦN 1

### 11.1. Kiểm soát bắt buộc

- Băm mật khẩu bằng Argon2id (hoặc bcrypt cấu hình đúng), policy độ dài, không lưu plain text.
- Session auth bằng cookie `HttpOnly`, `Secure` trong HTTPS, `SameSite` thích hợp; triển khai bảo vệ CSRF nếu dùng cookie và các method thay đổi dữ liệu; nếu chọn JWT phải thiết kế refresh/revoke an toàn.
- RBAC và **object-level authorization** trên server; phân biệt `401` và `403`.
- Validation DTO, query parameterization/ORM chống SQL injection; React escaping và CSP chống XSS; giới hạn upload.
- Rate limit/login throttling, xử lý khóa tạm thời phù hợp và audit login fail/success.
- Security headers, CORS allowlist, HTTPS khi triển khai, secrets bằng env/secret store; không commit `.env`.
- Audit với thao tác: login fail, đổi quyền, nạp/hoàn tiền, thay bảng giá, mở/đóng phiên, thay cấu hình camera.
- Error handling không lộ đường dẫn máy chủ/stack/SQL; truy xuất log theo quyền.
- Kiểm soát transaction và idempotency cho nghiệp vụ tiền.

### 11.2. Test case bảo mật

| ID | Kiểm thử | Kết quả mong đợi |
|---|---|---|
| SEC-01 | Staff gọi endpoint sửa bảng giá | 403, có audit phù hợp |
| SEC-02 | Customer truy cập giao dịch của người khác | Bị từ chối/404, không lộ metadata |
| SEC-03 | Input chứa payload XSS | Được encode/validation, không thực thi JS |
| SEC-04 | SQL injection trong tìm kiếm | Không thay đổi query logic |
| SEC-05 | Login sai liên tiếp | Rate limit/throttling, ghi log và cảnh báo |
| SEC-06 | Gọi API nội bộ ghế không có token service | 401/403 |
| SEC-07 | Submit kết thúc phiên 2 lần | Một lần tính phí, không double debit |
| SEC-08 | Nạp tiền với idempotency key trùng | Không cộng tiền hai lần |
| SEC-09 | Truy cập hệ thống không HTTPS trong deploy | Redirect/deny theo cấu hình |
| SEC-10 | Token/cookie hết hạn | Không truy cập được resource cần auth |

### 11.3. Tài liệu môn Web

- Yêu cầu chức năng/phi chức năng, actor, use case, ma trận phân quyền.
- ERD, use case diagram, activity diagram, sequence diagram cho mở/đóng phiên/nạp tiền.
- Threat model dạng STRIDE hoặc bảng rủi ro + mitigation, OpenAPI.
- Test report: functional, authorization, transaction, input validation, dependency security.

## 12. XỬ LÝ ẢNH — NỘI DUNG HỌC PHẦN 2

### 12.1. Pipeline

1. Nguồn camera (RTSP nếu thực tế) hoặc video file demo.
2. Decode khung hình bằng OpenCV; resize, chọn FPS xử lý hợp lý.
3. Dùng detector người (YOLO hoặc công cụ phù hợp) tạo bounding boxes.
4. Cấu hình **ROI polygon** ứng với mỗi ghế, ánh xạ người↔ghế bằng điểm chân/độ giao vùng, thử nghiệm tiêu chí có ít nhầm lẫn nhất.
5. Áp dụng confidence threshold + temporal smoothing/hysteresis để giảm nhấp nháy.
6. Tạo `EMPTY | OCCUPIED | UNKNOWN` với confidence; gửi event khi chuyển trạng thái ổn định.
7. Cập nhật Backend qua token service; xử lý reconnect/retry/backoff và dedup.
8. Lưu metric và minh chứng trên video có quyền sử dụng.

### 12.2. Tình huống khó cần kiểm thử

- Ghế bị che một phần, người đứng phía sau nhưng không ngồi, người di chuyển qua lối đi.
- Nhiều ghế gần nhau; góc camera không nhìn rõ.
- Ghế trống nhưng máy đang có phiên; người ngồi nhưng chưa bắt đầu phiên.
- Mất camera, khung hình đen, fps thấp, camera thay đổi góc.
- Video có độ phân giải khác nhau.

### 12.3. Đánh giá

Tạo tập gán nhãn ghế theo frame/đoạn video, tách data test độc lập; công bố confusion matrix và Precision/Recall/F1 cho `OCCUPIED`/`EMPTY`; tỷ lệ `UNKNOWN`, latency và FPS. So sánh baseline (không smoothing) với smoothing. Không khẳng định độ chính xác chưa đo.

### 12.4. Quyền riêng tư

Chỉ phát hiện hiện diện, không nhận dạng mặt. Hạn chế lưu video, có thông báo khi ghi hình thật, kiểm soát người có quyền xem; dữ liệu demo nên dùng video do nhóm tự quay có đồng ý hoặc tài nguyên có giấy phép phù hợp.

## 13. PHÂN TÍCH DỮ LIỆU — NỘI DUNG HỌC PHẦN 3

### 13.1. Nguồn và schema log

- `AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILED`, `ACCESS_DENIED`, `ROLE_CHANGED`, `PRICE_CHANGED`.
- `SESSION_STARTED`, `SESSION_ENDED`, `SESSION_MOVED`, `TOP_UP_CONFIRMED`, `REFUND_CONFIRMED`.
- `SEAT_OCCUPANCY_CHANGED`, `SEAT_OCCUPIED_NO_SESSION`, `CAMERA_DISCONNECTED`.
- `SERVICE_UNHEALTHY`, `SCRIPT_STARTED`, `SCRIPT_FAILED`, `SCRIPT_COMPLETED`.

Chuẩn hóa tối thiểu: `event_id`, `event_type`, `occurred_at` UTC, `actor_id?`, `entity_type/id?`, `request_id?`, `severity`, `source`, `metadata_json` lọc bí mật.

### 13.2. Quy trình ETL/EDA

1. Ingest JSON/CSV từ script, kết nối dữ liệu theo ID.
2. Kiểm tra schema, timestamp, missing values, duplicate, timezone.
3. Tạo tập feature: số login fail/5 phút, tỷ lệ 403, số hoàn tiền/ngày, lệch ghế-phiên, phân bố thao tác theo giờ.
4. EDA: lượng sự kiện theo thời gian, top rule, khu vực/máy, nhóm sự cố.
5. Rule-based detection cho P0 (diễn giải rõ được).
6. P2 khi đủ dữ liệu: Isolation Forest và đối chiếu baseline rule; không thổi phồng giá trị ML.
7. Lưu result, bằng chứng và dashboard truy vấn theo cửa sổ thời gian.

### 13.3. Chỉ số dashboard

- KPI: active sessions, số login fail, số cảnh báo mở, tỷ lệ sự kiện bị từ chối, phát hiện ghế lệch.
- Biểu đồ theo giờ/ngày; stacked by event severity; histogram login failure; top affected accounts/machines (ẩn định danh nhạy cảm khi demo); thời gian xử lý cảnh báo.
- Bộ lọc: từ ngày–đến ngày, severity, source, zone, event type.

### 13.4. Đánh giá phát hiện bất thường

Đánh nhãn synthetic/test cases thành `normal`/`anomaly` (có giới hạn phản ánh thực tế). Tính Precision/Recall/F1 cho nhãn cảnh báo, số false positives; nêu giới hạn synthetic dataset. Phân biệt **bảo mật** và **gian lận vận hành**, không đưa ra cáo buộc cá nhân.

## 14. NGÔN NGỮ KỊCH BẢN JS — NỘI DUNG HỌC PHẦN 4

### 14.1. Yêu cầu độc lập

Scripts nằm riêng ở `scripts/`, chạy bằng lệnh `node ...` hoặc npm CLI. Là chương trình CLI/batch chạy thủ công/theo cron, có input/output rõ ràng; không chỉ là các hàm NestJS.

| Tệp | Input | Output | Kỹ thuật JS minh họa |
|---|---|---|---|
| `collect-logs.js` | API logs, cursor | JSONL/CSV chuẩn | fetch, async/await, pagination |
| `process-logs.js` | JSONL/CSV thô | Clean dataset, summary | fs/streams, map/filter/reduce |
| `sync-seats.js` | Video demo event/JSONL/API | Đồng bộ API ghế | HTTP, retry, dedup |
| `detect-rules.js` | Dataset log | anomaly candidate JSON | date windows, grouping, rule config |
| `generate-report.js` | Analytics API/dataset | Markdown/CSV report | template strings, file export |
| `backup-database.js` | PostgreSQL authorized | backup + checksum/status | child_process safe args, fs; no password log |
| `check-status.js` | Danh sách service | JSON health summary | Promise.allSettled, timeout |
| `scheduler.js` | Cron config | Tác vụ theo lịch | node-cron, mutex, error boundaries |
| `cli.js` | flags/commands | help/exit codes | process.argv hoặc commander |

### 14.2. Ví dụ lệnh cần có sau khi implement

```bash
node scripts/src/cli.js --help
node scripts/src/cli.js logs:collect --from=2026-11-20 --dry-run
node scripts/src/cli.js logs:process --input=./datasets/synthetic/events.jsonl --output=./tmp/cleaned.csv
node scripts/src/cli.js seats:sync --input=./datasets/synthetic/seat-events.jsonl --dry-run
node scripts/src/cli.js report:daily --date=2026-11-21 --output=./tmp/daily-report.md
node scripts/src/cli.js health:check
```

> Các dòng trên là **giao diện CLI mục tiêu**, không phải khẳng định đã có mã nguồn chạy được. Khi triển khai phải test từng lệnh.

### 14.3. Chất lượng script

- Có `--help`, README, ví dụ input/output, mã thoát 0/khác 0.
- Có `--dry-run` cho thao tác ghi dữ liệu; hạn chế chỉnh sửa dữ liệu thật.
- File output chỉ ghi vào path được cấu hình, atomic write khi cần.
- Dữ liệu log lớn đọc streaming thay vì giữ tất cả trong RAM khi có thể.
- Retry giới hạn, không lặp vô hạn, không xử lý sự kiện cũ hai lần.
- Không lưu API token ở code; dùng env không commit.
- Unit test parser/filters/rules, integration test API mock.

## 15. TIÊU CHÍ PHI CHỨC NĂNG (NFR)

| ID | Yêu cầu | Mục tiêu kiểm chứng cho demo |
|---|---|---|
| NFR-01 | Bảo mật | Endpoint viết có auth và RBAC; test từ chối quyền chạy qua |
| NFR-02 | Toàn vẹn tài chính | Không double debit/top-up khi request lặp |
| NFR-03 | Dễ quan sát | Có logs, request ID, job status, health |
| NFR-04 | Độ tin cậy AI | Mất video tạo UNKNOWN, không suy ra EMPTY |
| NFR-05 | Khả năng phục hồi | Worker lỗi không làm sai giao dịch Web |
| NFR-06 | Hiệu năng demo | API danh sách có pagination, sơ đồ 24 máy tải ổn định trên máy dev |
| NFR-07 | UX | Loading/empty/error, keyboard/focus, diễn giải hai trạng thái ghế/phiên |
| NFR-08 | Dễ triển khai | Có `.env.example`, seed, migration, README chạy dev |
| NFR-09 | Tính kiểm thử | Unit/integration/e2e cho luồng chính + scripts + AI tests |
| NFR-10 | Quyền riêng tư | Không giữ bí mật và dữ liệu mặt trong logs; giới hạn retention video |

## 16. TEST PLAN & KỊCH BẢN END-TO-END

| ID | Case | Kết quả mong đợi |
|---|---|---|
| TC-01 | Mở phiên PC-08 rảnh | Tạo session ACTIVE, có giá snapshot, event log |
| TC-02 | Hai nhân viên mở cùng máy đồng thời | Chỉ một phiên hợp lệ |
| TC-03 | Kết thúc phiên 90 phút giá 10.000/giờ | 15.000 VND, đúng một giao dịch xác nhận |
| TC-04 | Gửi kết thúc phiên hai lần | Không tính tiền hai lần |
| TC-05 | Nạp tiền cùng idempotency key hai lần | Số dư chỉ cộng một lần |
| TC-06 | Staff sửa bảng giá bằng API | 403 |
| TC-07 | Customer xem giao dịch người khác | Không truy cập được |
| TC-08 | 5 login fail/5 phút | Log + alert rule theo policy, tránh trùng |
| TC-09 | Ghế OCCUPIED, phiên không tồn tại 180 giây | Tạo mismatch event và cảnh báo kiểm tra |
| TC-10 | Camera disconnect | Ghế UNKNOWN, sự kiện trạng thái camera |
| TC-11 | Ghế EMPTY nhưng phiên ACTIVE | Không tự kết thúc phiên, chỉ gợi ý kiểm tra |
| TC-12 | Script chạy lại cùng cursor/event | Không nhân đôi log/observation |
| TC-13 | Đổi quyền Admin → Staff | Quyền bị cập nhật và audit ghi lại |
| TC-14 | DB lỗi khi settle | Rollback; không kết thúc giả và không thay đổi nửa chừng |
| TC-15 | Admin xác minh alert | Lifecycle + note + audit đúng |

### Demo liên môn nên bảo vệ

1. Nhân viên tạo khách demo, nạp tiền demo, mở PC-08.
2. Trên Web hiển thị phiên `ACTIVE`, bảng giá và thời gian.
3. Camera/video demo gửi `OCCUPIED` tại ghế 08; Web hiển thị riêng trạng thái ghế.
4. Tạo tình huống ghế 09 `OCCUPIED` nhưng máy 09 chưa có phiên, chờ threshold.
5. JavaScript script thu thập event, analytics xử lý, tạo cảnh báo.
6. Admin mở dashboard, xem bằng chứng log, chuyển trạng thái điều tra rồi đóng.
7. Kết thúc phiên PC-08; xác nhận thanh toán và tra cứu audit giao dịch.
8. Demo thêm một thử nghiệm 403/SQL injection input validation hoặc hai request kết thúc song song.

## 17. LỘ TRÌNH TRIỂN KHAI (KHÔNG LÀM TẤT CẢ CÙNG LÚC)

### Phase 0 — Phân tích, kiến trúc, quản trị phạm vi

**Đầu việc:** khảo sát repo/env; ghi giả định; kiến trúc C4/context; actor & permission matrix; UC P0; ERD; API contract; luồng bảo mật và rủi ro; UI sitemap; backlog milestones; quyết định công nghệ nhất quán.  
**Bàn giao:** `docs/implementation-plan.md`, `docs/requirements.md`, `docs/assumptions.md`, `docs/diagrams/*`, `docs/api/*` và task checklist.  
**Điều kiện qua phase:** tài liệu rõ, không mâu thuẫn trạng thái, tiền, ownership giữa service.

### Phase 1 — Foundation & Web Security

**Đầu việc:** monorepo, web shell, api skeleton, Postgres, migration, seed, auth, RBAC, audit, health, CI/test scaffolding, error handler.  
**Bàn giao:** đăng nhập được Admin/Staff demo; endpoint phân quyền chạy và test 401/403.  
**Điều kiện qua phase:** repo chạy được từ README; không có secret commit.

### Phase 2 — Cyber Operations MVP

**Đầu việc:** zones, stations, seats, pricing, customers, start/end session, money ledger, sơ đồ phòng máy, concurrency/idempotency tests.  
**Bàn giao:** một luồng mở→đóng→thu tiền end-to-end bằng Web.  
**Điều kiện qua phase:** case TC-01→TC-07, TC-14 đạt.

### Phase 3 — Image Processing MVP

**Đầu việc:** config camera+ROI, video pipeline, detect person, output seat observations, API + UI, UNKNOWN khi mất camera, metric dataset.  
**Bàn giao:** demo file video với seat events và một cảnh báo mismatch.  
**Điều kiện qua phase:** TC-09→TC-11, log & đánh giá AI có số đo thật.

### Phase 4 — JavaScript Automation

**Đầu việc:** CLI, logs collection/normalization, seats sync, rule detector, scheduler, job-history, fixtures/tests.  
**Bàn giao:** các lệnh Node.js chạy được từ terminal, README và báo cáo output.  
**Điều kiện qua phase:** test parser/dedup/job failures và TC-12 đạt.

### Phase 5 — Data Analytics & Security Dashboard

**Đầu việc:** normalized dataset, EDA, rule metrics, charts, alerts lifecycle, filters; cân nhắc P2 ML sau khi có nhãn.  
**Bàn giao:** báo cáo phân tích, dashboard thật, alert review + case study.  
**Điều kiện qua phase:** TC-08, TC-15 và ít nhất 5 nhóm bất thường có kịch bản test.

### Phase 6 — Integration, Report & Defense

**Đầu việc:** E2E demo, bugfix, security review, load smoke, deployment demo, screenshots/video, 4 báo cáo chuyên môn độc lập, presentation.  
**Điều kiện hoàn thành:** một demo liên môn chạy lặp lại được, mọi dữ liệu mô phỏng được đánh dấu, known limitations được công bố.

## 18. SƠ ĐỒ CẦN TẠO TRONG `docs/diagrams/`

1. `system-context.md` — Context diagram + actor boundary.
2. `usecase-overview.md` — Use Case toàn hệ thống, **chỉ mục tiêu Actor**.
3. `usecase-web.md` — Tài khoản/phiên/khách/giao dịch.
4. `usecase-image.md` — Thiết lập camera, ROI, giám sát.
5. `usecase-analytics.md` — Dashboard, quản lý cảnh báo.
6. `usecase-scripting.md` — Script CLI, scheduler, báo cáo.
7. `erd.md` — ERD chi tiết, chỉ rõ unique/index/FK.
8. `sequence-session-start.md` — Kiểm tra máy + transaction chống trùng.
9. `sequence-session-end.md` — Tính phí + payment/ledger + rollback.
10. `sequence-seat-event.md` — Video→AI→API→worker→analytics→alert.
11. `activity-alert-investigation.md` — Admin kiểm tra và phân loại alert.

Ưu tiên Mermaid và file văn bản dễ chỉnh, có thể xuất SVG/PNG để đưa vào báo cáo; nếu dùng PlantUML thì lưu cả source.

## 19. DELIVERABLE CHO 4 HỌC PHẦN

| Thư mục | Nội dung báo cáo cần có |
|---|---|
| `docs/01-web-security/` | Lý do chọn đề tài; nghiệp vụ; UC; ERD; kiến trúc; secure development; threat model; RBAC; test; ảnh demo; kết luận |
| `docs/02-image-processing/` | Vấn đề nhận diện; tiền xử lý; ROI; mô hình; dataset & nhãn; thử nghiệm; Precision/Recall/F1; ảnh/video demo; hạn chế |
| `docs/03-data-analytics/` | Mục tiêu; nguồn log; schema; ETL/EDA; visualization; rules/anomaly; confusion matrix; dashboard; giới hạn dữ liệu mô phỏng |
| `docs/04-scripting-language/` | Mục tiêu; thiết kế script; JS kỹ thuật sử dụng; CLI & cron; input/output; test, retry và demo terminal; hạn chế |

Cần tách đóng góp từng môn bằng evidence thực tế và mã nguồn liên quan, tránh 4 báo cáo mô tả giống nhau.

## 20. DEFINITION OF DONE — QUY TẮC CHẤT LƯỢNG MỖI TASK

Một task chỉ hoàn thành khi:

- Có mục đích và mapping đến UC + ưu tiên.
- Mã nguồn thực sự chạy; liên kết Backend, DB hoặc mock được đánh nhãn rõ.
- Có validation, auth/permission nếu liên quan.
- Có test tối thiểu một happy path + một negative/edge case.
- Có migration/seed nếu sửa schema, có cập nhật API contract.
- UI có loading/empty/error và phản hồi sau thao tác.
- Không có secret trong code/log; không che lỗi bằng hardcode.
- Có lệnh chạy và cách xác minh, trình bày đầu ra kiểm thử thật.
- Đã cập nhật `docs/implementation-plan.md`, đánh dấu `TODO/IN_PROGRESS/DONE`.

## 21. CÁC QUYẾT ĐỊNH CẦN GHI NHẬN TRƯỚC KHI TRIỂN KHAI

AI phải chọn và ghi trong `docs/assumptions.md` (không hỏi những điều có thể mặc định an toàn):

1. Runtime package manager: npm hoặc pnpm (ưu tiên phù hợp repo).
2. ORM: Prisma hay TypeORM; migration workflow.
3. Session auth: cookie session hoặc JWT có refresh; lý do và rủi ro.
4. Mô hình thanh toán MVP: chọn **trả sau + ví nếu đủ tiền lúc kết thúc** theo tài liệu này, có thể cấu hình sau.
5. Thời gian/tiền: timestamp UTC, VND integer, giá theo giờ, round-up 1 VND.
6. Sơ đồ ghế: 1 máy ↔ 1 ghế cho MVP.
7. Cách đồng bộ seat event: POST nội bộ có token service và event_id unique.
8. Threshold mismatch: 180 giây mặc định **có thể đổi**.
9. Video test: file giả lập/được cho phép; không tự lấy livestream riêng tư.
10. Phân tích: rule-first, ML chỉ thêm khi đủ điều kiện đánh giá.
11. Scope deploy: local Docker Compose trước; production là P2.

## 22. YÊU CẦU ĐỐI VỚI AI KHI THỰC HIỆN

AI lập trình cần:

- Đọc toàn bộ spec, duy trì bảng truy vết `UC → API → DB → UI/service → tests → subject`.
- Phân tích **mâu thuẫn**, tính khả thi, rủi ro và đề xuất chia nhỏ thành sprint/task rõ đầu ra.
- Chỉ implement phase hiện tại sau khi bảo đảm foundation; nếu repo trống, Phase 0 rồi tạo skeleton Phase 1.
- Không tự tạo 78 trang hoặc 78 endpoints. Ưu tiên vertical slices chạy end-to-end.
- Không dùng dữ liệu rác giả làm phân tích thật. Các case thử nghiệm phải ghi nguồn synthetic.
- Không tuyên bố AI chính xác XX% nếu chưa đo; không tuyên bố hệ thống điều khiển máy thật nếu không có Agent.
- Bất cứ lúc nào sửa một luồng tiền/role/camera event phải kiểm thử toàn vẹn và negative case.
- Trong mỗi lượt phản hồi, nêu: **đã phân tích gì**, **đã sửa file nào**, **đã chạy lệnh/test gì (kết quả thật)**, **đang còn rủi ro gì**, **bước tiếp theo**.

---

## PHỤ LỤC A — DANH SÁCH USER STORIES MVP ĐẦU TIÊN

- **US-01 (Admin):** Là chủ Cyber, tôi muốn quản lý khu vực/máy để cấu hình phòng máy đúng thực tế.
- **US-02 (Staff):** Là nhân viên, tôi muốn xem trạng thái phiên theo sơ đồ để chọn máy rảnh.
- **US-03 (Staff):** Tôi muốn mở phiên chơi cho khách để bắt đầu tính thời gian.
- **US-04 (Staff):** Tôi muốn kết thúc phiên, tính phí, thu tiền mà không bị trừ hai lần.
- **US-05 (Admin):** Tôi muốn quản lý vai trò/nhân viên để ngăn thao tác trái quyền.
- **US-06 (Staff):** Tôi muốn nạp tiền ví có lịch sử để đối soát.
- **US-07 (Admin):** Tôi muốn ghế hiển thị tình trạng từ AI để phát hiện sai lệch với phiên.
- **US-08 (Admin):** Tôi muốn xem log đăng nhập thất bại và cảnh báo để kiểm tra sự cố.
- **US-09 (Nhóm môn Script):** Tôi muốn chạy lệnh CLI JS và xuất dataset chuẩn hóa để cung cấp cho Analytics.
- **US-10 (Nhóm môn Analytics):** Tôi muốn dashboard theo thời gian/sự kiện và xác minh cảnh báo để trình diễn kết quả phân tích.

## PHỤ LỤC B — ĐỊNH NGHĨA TÍNH NĂNG NÂNG CAO, KHÔNG NẰM TRONG MVP

- PC Agent giao tiếp bảo mật, gửi heartbeat, khóa/mở máy trạm, bảo vệ chống mạo danh.
- Đặt chỗ máy, giá theo thời điểm, gói giờ, khuyến mãi, quản lý kho.
- Multi-branch, tenancy isolation, multi-camera orchestration.
- Online payment gateway (cần tích hợp chính thức + xác minh webhook).
- 2FA, SIEM export, dashboard đa tầng, ML anomaly detection production-grade.

**Kết luận:** Đây là đặc tả gốc để AI chia nhỏ công việc và xây dựng **một** hệ thống CyberGuard phục vụ 4 môn. Cần ưu tiên đúng nghiệp vụ + an toàn dữ liệu + demo chạy được, thay vì dàn trải giao diện chưa có logic.
