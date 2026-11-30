# CyberGuard

Hệ thống quản lý Cyber Game: vận hành phòng máy, bảo mật web, giám sát ghế bằng xử lý ảnh, phân tích dữ liệu và tự động hóa bằng JavaScript. Tài liệu ở [`docs/`](docs/README.md); kế hoạch chi tiết ở [`docs/implementation-plan.md`](docs/implementation-plan.md).

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `apps/api` | NestJS 10 + Prisma 6 (PostgreSQL 16) — REST `/api/v1` |
| `apps/web` | React 18 + Vite 5 + Tailwind 3 |
| `services/image-processing` | Python/OpenCV/YOLO — quan sát ghế, CLI và đánh giá |
| `scripts` | JavaScript CLI, thu thập log, đồng bộ ghế, scheduler |
| `packages/shared-contracts` | Enum, event type, permission, JSON Schema dùng chung |
| `infra/` | Script khởi tạo DB cho Docker |
| `docs/` | Phân tích, sơ đồ, phase/task, báo cáo, tài liệu từng môn |

## Chạy dev

Yêu cầu: Node 22 (`.nvmrc`), npm 10, Docker; Python 3.11+ cho xử lý ảnh.

```bash
npm install
cp .env.example .env          # điền POSTGRES_PASSWORD, khớp DATABASE_URL/TEST_DATABASE_URL, và các SEED_* (mật khẩu ≥ 10 ký tự)
npm run db:up                 # Postgres 16 ở cổng host 55432 (tạo sẵn DB cyberguard + cyberguard_test)
npm run db:migrate            # prisma migrate deploy (KHÔNG dùng prisma db push)
npm run db:seed               # Admin admin / Staff staff1, staff2 / Customer customer01, customer02 + service token
npm run dev:api               # http://localhost:3000/api/v1/health
npm run dev:web               # http://localhost:5173 (proxy /api → :3000)
```

Camera cần `CAMERA_SECRET_KEY` là khóa base64 32 byte. Sinh một lần và lưu vào `.env`:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

Giữ nguyên khóa để đọc lại nguồn camera đã mã hóa. API chỉ trả nguồn đã che. Camera chỉ gửi quan sát ghế, không điều khiển phiên hay thanh toán.

Đăng nhập bằng `admin` + giá trị `SEED_ADMIN_PASSWORD` trong `.env`. Seed từ chối chạy khi `NODE_ENV=production`.

## Tự cấu hình phòng máy và vị trí

Chạy `npm run db:migrate` sau khi cập nhật mã nguồn để thêm dữ liệu bố trí phòng (migration `0006_floor_layout`), rồi khởi động lại API.

Đăng nhập **Admin**, mở `/floor` hoặc `/stations`:

1. Chọn **Thêm phòng/khu**, nhập mã và tên, ví dụ `TANG-2` / `Phòng VIP tầng 2`.
2. Chọn **Thêm hàng loạt máy**, chọn khu, tiền tố (`PC`, `VIP`, …) và số lượng (1–100). Số bắt đầu tự tiếp nối mã máy hiện có; có thể sửa. Mỗi máy có một ghế được gán sẵn. Trùng mã máy/ghế sẽ hủy toàn bộ đợt tạo.
3. Tại `/floor`, chọn **Bố trí [mã khu]**, đặt số hàng/cột. Kéo thả máy hoặc chọn máy rồi bấm ô đích; ô có máy sẽ đổi chỗ. Chừa ô trống làm lối đi hoặc dùng **Tự xếp theo hàng**.
4. Bấm **Lưu bố trí** để lưu vào PostgreSQL. **Hủy bố trí** bỏ bản nháp. Nhân viên xem được sơ đồ nhưng không sửa bố trí. Khi người khác đã sửa hoặc thêm máy, bản lưu cũ bị từ chối để tránh ghi đè.
5. Đặt giá cho khu mới trong `/pricing` trước khi mở phiên chơi. Nếu cần giám sát ghế, gán ROI camera cho ghế mới trong `/cameras`.

Các bộ lọc không dồn lại vị trí máy: ô máy bị lọc được đánh dấu để giữ nguyên sơ đồ thực tế. Các ghế mới ban đầu là UNKNOWN cho tới khi có nguồn quan sát.

## Cấp tài khoản chơi cho khách

Admin và nhân viên cấp tài khoản hội viên tại `/customers` bằng quyền `customers.manage`. Khách không tự đăng ký và không được chọn vai trò quản trị.

- **Khách mới:** bấm **Thêm khách**, để bật **Tạo tài khoản chơi cho khách**, nhập **CCCD bắt buộc (12 chữ số)**, tên đăng nhập và mật khẩu ban đầu (có thể sinh tự động), rồi **Tạo và cấp tài khoản**. Hồ sơ, ví và tài khoản được tạo trong cùng một giao dịch; trùng tên đăng nhập hoặc CCCD sẽ hủy toàn bộ thao tác.
- **Hồ sơ đã có:** bấm **Cấp tài khoản** trên dòng khách. Nếu hồ sơ chưa có CCCD, phải bổ sung ngay trong biểu mẫu cấp. Số dư ví và lịch sử được giữ nguyên. Mỗi hồ sơ có tối đa một tài khoản đăng nhập.
- **Bàn giao:** màn hình kết quả cho sao chép tên đăng nhập và mật khẩu để giao cho khách. Mật khẩu chỉ hiển thị trong lần cấp này, không được lưu dạng rõ hoặc cho xem lại trên API. Khách đổi mật khẩu tại `/account` sau khi đăng nhập.
- **Khách vãng lai:** bỏ chọn tạo tài khoản để chỉ tạo hồ sơ và ví; CCCD là tùy chọn trong trường hợp này. Khi cấp tài khoản sau phải bổ sung CCCD.
- **Khách đăng nhập:** trang chủ hiển thị số dư, phiên chơi và giao dịch ví của chính họ. Nhân viên thực hiện nạp tiền và mở phiên tại quầy. Mục `/users` dành cho Admin quản lý tài khoản nhân viên/quản trị.
- **Kiểm tra tại quầy:** bấm **Chi tiết** trên dòng khách để xem hồ sơ, số dư ví, lịch sử giao dịch/phiên chơi có phân trang, trạng thái tài khoản, lần đăng nhập và lần đổi mật khẩu gần nhất. Lịch sử được lọc theo đúng khách và chỉ tải khi người xem có quyền tương ứng.
- **Khách quên mật khẩu:** trong **Chi tiết → Đặt lại mật khẩu**, nhập/sinh mật khẩu mới và xác nhận, rồi bàn giao ở màn hình kết quả. Mọi phiên đăng nhập cũ của khách bị thu hồi; API và nhật ký không trả hoặc lưu mật khẩu rõ. Thao tác được ghi audit `PASSWORD_RESET` với người thực hiện. Khách đang bị khóa vẫn cần mở khóa riêng.
- **Khóa/mở tài khoản khách:** dùng nút trong **Chi tiết**, xác nhận đúng tên đăng nhập. Khóa thu hồi các phiên đăng nhập; mở khóa xóa cả khóa tạm do đăng nhập sai. Các endpoint này chỉ thao tác tài khoản liên kết có vai trò `CUSTOMER`, không dùng để sửa tài khoản nhân viên/Admin. Tài khoản và lịch sử ví/phiên chơi được giữ lại.

Đây là tài khoản đăng nhập CyberGuard. Điều khiển đăng nhập, khóa/mở máy Windows thật vẫn cần PC Agent, nằm ngoài luồng Web hiện tại.

CCCD được giữ dạng chuỗi để không mất số 0 đầu. Admin/nhân viên dùng **Cập nhật CCCD** để bổ sung hoặc sửa hồ sơ; không được xóa CCCD khi khách đã có tài khoản. Danh sách chỉ hiển thị 4 số cuối; số đầy đủ chỉ có ở API `GET /customers/:id/identity` với quyền `customers.manage`, trả `Cache-Control: no-store`. Nhật ký không ghi CCCD đầy đủ. Đây là kiểm tra định dạng, không xác minh giấy tờ với cơ quan cấp. Chạy `npm run db:migrate` sau cập nhật để áp dụng migration `0007_customer_citizen_id`.

## Thanh toán QR ngân hàng

Chạy `npm run db:migrate` để áp dụng migration `0008_bank_qr`, sau đó khởi động lại API nếu đang chạy. Không cần seed lại dữ liệu đang dùng.

1. Admin mở **Thanh toán QR** (`/qr-payments`), chọn ngân hàng, nhập số tài khoản và tên chủ tài khoản, bật nhận QR rồi **Lưu cấu hình QR**. Ban đầu QR tắt và không có tài khoản nhận tiền mẫu.
2. Nạp ví: **Khách hàng → Nạp tiền → Chuyển khoản QR → Tạo QR nạp ví**. Số tiền và mã chuyển khoản được điền trong QR; tạo/quét mã chưa cộng tiền vào ví.
3. Tiền phiên: chọn **Chuyển khoản QR** khi kết thúc phiên; hệ thống chốt phí trước khi tạo mã. Hoặc vào **Phiên chơi → Khoản chờ thanh toán → Thanh toán QR**.
4. Nhân viên kiểm tra tiền vào ngân hàng, nhập **Mã giao dịch trên ngân hàng**, tích đã nhận đủ tiền và xác nhận. Hệ thống chỉ cộng ví hoặc đánh dấu hóa đơn đã trả một lần; mã ngân hàng không được dùng lại cho giao dịch khác.
5. Đóng cửa sổ không xóa giao dịch. Mở lại tại **Thanh toán QR**, lọc trạng thái, xem QR hoặc lịch sử. Chỉ hủy yêu cầu khi khách chưa chuyển tiền; việc hủy không chặn ngân hàng nhận chuyển khoản.

QR tạo tại máy chủ bằng thư viện `vietqr`, không cần API key hoặc dịch vụ ảnh ngoài. QR đang chờ giữ tài khoản nhận tiền lúc tạo. Hiện xác nhận tại quầy, **chưa tích hợp webhook/tự động đối soát ngân hàng**. Tài liệu thiết kế và API: [bank-qr.md](docs/api/bank-qr.md).

## Màn hình máy khách và chat trực tiếp với quầy

Chạy `npm run db:migrate` để áp dụng `0009_client_chat`, khởi động lại API và tải lại Web để nhận quyền `chat.manage` mới cho Admin/Staff. Không cần seed lại dữ liệu.

1. Quầy cấp tài khoản và nạp ví tại `/customers`, theo dõi tin nhắn tại `/chat`.
2. **Thiết lập từng máy:** vào **Máy trạm → Màn hình khách** của đúng dòng máy, sao chép liên kết và mở trên máy đó, ví dụ `/client?station=PC-03` hoặc `/client?station=VIP-17`. Lưu làm trang bắt đầu. Trình duyệt nhớ mã máy qua tải lại và sau khi khách đăng xuất; không có máy mặc định PC-08. Dùng trình duyệt/profile riêng cho khách để tách cookie với tài khoản quầy.
3. **Chọn máy trong phòng 3D rồi đăng nhập:** mở `/client` không kèm mã máy, hoặc chọn **Chọn máy trong phòng 3D** tại trang đăng nhập. Phòng lấy máy và bố trí thật từ hệ thống. Bấm mã máy trống để nhân vật đi đến ghế, rồi mới hiện form tài khoản; có thể tự đi bằng W/A/S/D hoặc phím mũi tên, nhấn E ở gần máy, kéo/vuốt xoay phòng và cuộn để thu phóng. Máy bận/bảo trì bị khóa chọn, trạng thái cập nhật mỗi 5 giây. Trên điện thoại có nút di chuyển và Tìm nhanh. Đi/chọn máy chưa mở phiên; đăng nhập thành công vào máy mới bắt đầu tính giờ. Khách đã đăng nhập chọn máy xong bấm **Bắt đầu sử dụng máy**. Cần ví có tiền và khu có bảng giá; API kiểm tra lại để tránh hai người cùng nhận một máy. Liên kết thiết lập `/client?station=...` vẫn mở thẳng form của đúng máy; phiên đang chơi được khôi phục khi tải lại.
   Mở `/client` bằng tài khoản quản lý cũng phải chọn máy trong phòng 3D trước. Sau khi chọn, dùng cửa sổ riêng cho khách hoặc bấm **Đăng xuất quản lý để đăng nhập khách**; hệ thống giữ đúng máy vừa chọn. Máy cũ trong bộ nhớ không tự bỏ qua bước chọn.
4. **Màn hình sử dụng:** hiển thị máy, số dư, thời gian đã chơi, tiền giờ và thời gian còn chơi được ước tính. Khách mở **Gọi món**, **Trò chuyện với quầy**, **Nạp tiền** hoặc trang **Tài khoản** (`/member`) để xem lịch sử. Khách đăng nhập từ `/login` cũng được đưa đến màn hình máy thay vì trang quản trị. Xem tài khoản/lịch sử trong cùng trình duyệt vẫn giữ heartbeat của đúng máy.
   Khi chat, thông tin phiên được thu gọn để giữ ô nhập/nút gửi trong vùng nhìn thấy. Enter gửi, Shift+Enter xuống dòng; câu gợi ý chỉ điền bản nháp. Đổi sang Gọi món rồi quay lại vẫn giữ nội dung đang soạn. Phía quầy có inbox riêng và nút quay lại danh sách trên điện thoại. Tin nhắn cuộn độc lập, không đẩy ô nhập xuống cuối trang.
5. **Đăng xuất & kết thúc phiên** chốt phí và thanh toán bằng ví; thiếu tiền thì ghi nợ để trả tại quầy. Màn hình trở về đăng nhập, vẫn nhớ máy cho khách tiếp theo. Đóng tab/mất mạng quá 45 giây chuyển sang mất kết nối và không tự dừng tính giờ. Thời gian còn lại là ước tính, chưa có tự khóa khi hết ví.

Nhận diện máy hiện dựa trên liên kết thiết lập và bộ nhớ trình duyệt, không phải xác minh phần cứng. Triển khai điều khiển đăng nhập/nguồn/màn hình Windows thật cần PC Agent và định danh thiết bị riêng. Cảm biến ghế IoT không tự đăng nhập hoặc kết thúc phiên. Chi tiết API: [client-chat.md](docs/api/client-chat.md).

## Menu đồ ăn, nước uống và gọi món tại máy

Chạy `npm run db:migrate` để áp dụng `0010_menu_orders`, sau đó khởi động lại API và tải lại Web. Migration cấp quyền `menu.manage` và `orders.manage` cho Admin/Staff hiện có; không cần seed lại tài khoản.

1. Quầy vào **Menu dịch vụ** (`/menu`) để thêm/sửa món, chọn **Đồ ăn / Nước uống / Khác**, giá bán, mô tả, báo hết món hoặc ngừng hiển thị. Có thể chạy riêng `npm -w apps/api run db:seed:menu` để thêm 9 món mẫu; chỉ thêm mã còn thiếu, giữ nguyên món đã sửa.
   Trong form **Thêm món / Sửa món**, chọn hoặc thay **Ảnh món** (JPG/PNG/WebP, tối đa 2 MB), xem trước rồi **Lưu món**. Có thể gỡ ảnh; menu khách tự hiển thị ảnh đã lưu. Chạy `npm install` và `npm run db:migrate` khi cập nhật tính năng ảnh (`0011_menu_images`).
2. Khách đăng nhập màn hình đã thiết lập của máy mình tại `/client`, chọn **Gọi món**, tìm/lọc món, thêm giỏ, tăng/giảm số lượng và ghi chú rồi **Gửi đơn đến quầy**. Giỏ được giữ khi chuyển giữa chat và menu trong cùng màn hình.
3. Quầy nhận thông báo **Đơn mới**, vào **Đơn gọi món** (`/orders`) để xử lý: **Nhận đơn → Bắt đầu chuẩn bị → Sẵn sàng giao → Đã giao món**. Có lọc trạng thái, chưa thanh toán, máy/tên khách và phân trang; danh sách tự cập nhật mỗi 5 giây.
   Trên `/floor`, mỗi ô máy hiển thị **biểu tượng tin nhắn + số chưa đọc** và **chuông + số đơn chờ nhận**. Bấm tin nhắn để mở đúng phiên; bấm chuông để xem đơn PENDING của đúng máy. Đọc tin/nhận hoặc hủy đơn làm giảm bộ đếm. Đơn chưa nhận vẫn hiện khi phiên chơi kết thúc. Tin nhắn cập nhật qua SSE, đơn mới cập nhật trong khoảng 5 giây khi sơ đồ đang mở.
4. Khách hủy được khi quầy chưa nhận; quầy hủy được trước khi giao. Lịch sử giữ tên món và giá tại thời điểm đặt. Món hết hàng/ẩn hoặc vừa đổi giá sẽ bị từ chối khi gửi, không tự tính theo giá mới.
5. Tiền món **thu tiền mặt riêng tại quầy**, không tự trừ ví hay cộng vào tiền giờ. Sau khi giao, nhân viên chọn **Xác nhận thu tiền** và xác nhận số tiền đã nhận. Doanh thu hôm nay cộng đơn đã thu đúng một lần; đơn chưa thu và đơn hủy không tính doanh thu.

Khách xem lịch sử của mình tại `/orders`, kể cả sau khi kết thúc phiên. Đơn đang xử lý vẫn còn ở quầy khi khách ngắt kết nối hoặc kết thúc phiên. Menu mẫu chỉ phục vụ dùng thử; quầy chỉnh giá và món theo thực tế. Chi tiết: [menu-orders.md](docs/api/menu-orders.md).

## Kiểm thử

```bash
npm run lint
npm test                                   # unit (API Jest + Web Vitest)
npm -w apps/api run test:e2e               # e2e API với Postgres thật (schema tạm e2e_<timestamp> trong cyberguard_test, tự xóa)
npx -w apps/web playwright install chromium   # lần đầu
npm -w apps/web run test:e2e               # Playwright: dựng schema e2e_web + API :3100 + Vite :5174
```

Không commit `.env`, video thật hay dữ liệu cá nhân.

## Camera và tự động hóa

- `/cameras`: Admin khai báo nguồn, bật/tắt và vẽ ROI. Ảnh mẫu ROI chỉ được đọc trên trình duyệt.
- `/floor`: phân biệt phiên chơi và quan sát ghế; mất camera → `UNKNOWN`. Cảnh báo chỉ yêu cầu kiểm tra, không tự đóng phiên.
- `/security`: Admin xem log thật; `/automation`: lịch sử các tác vụ.
- [Python Vision](services/image-processing/README.md): cài đặt, chạy video, mô phỏng, đánh giá.
- [JavaScript CLI](scripts/README.md): từng lệnh, env, chạy thử, scheduler và khôi phục.

Theo dõi nghiệm thu trong [Phase 3](docs/phases/phase-3-image-processing/README.md) và [Phase 4](docs/phases/phase-4-js-automation/README.md). Đánh giá YOLO trên video phòng máy có nhãn là điều kiện riêng; kết quả mô phỏng không thay cho độ chính xác trên dữ liệu thật.

### Demo không cần camera hoặc video thật

```bash
npm run demo:vision                     # tự sinh video có ghế/người và quan sát SIMULATED, chạy offline
npm run demo:vision -- --live           # API dev đang chạy: camera/ROI → quan sát → sơ đồ → mismatch
```

Mở `/floor` và `/cameras` để xem dữ liệu DEMO. Live demo dùng replay lịch sử được ghi rõ, giữ nguyên ngưỡng mismatch 180 giây; heartbeat giữ tín hiệu 120 giây. Dừng demo rồi đợi 30 giây để thấy ghế UNKNOWN. Chi tiết ở [README Vision](services/image-processing/README.md).

### Demo IoT: ESP32 + cảm biến ghế

```bash
npm run demo:iot                         # mở http://127.0.0.1:3210, không cần phần cứng/API
npm run demo:iot -- --live               # nối adapter vào API CyberGuard đã chạy
```

Có thanh khoảng cách, mô phỏng nhiễu/mất cảm biến/ngắt ESP32 và file sơ đồ/mã Wokwi. Tất cả dữ liệu gắn `SIMULATED`. [Hướng dẫn IoT Lab](scripts/iot/README.md).
