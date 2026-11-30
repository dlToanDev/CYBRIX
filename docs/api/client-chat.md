# Máy khách mô phỏng và chat với quầy

## Phạm vi

Màn hình `/client` là màn hình sử dụng của khách tại máy: đăng nhập, xem số dư/thời gian còn lại ước tính, gọi món, chat với quầy và kết thúc phiên. Trang chủ `/` của tài khoản CUSTOMER chuyển tới `/client`; `/member` giữ hồ sơ và lịch sử, dùng thanh điều hướng hội viên riêng, không có sidebar quản trị.

Máy được thiết lập bằng liên kết `/client?station=<mã máy thực tế>` từ **Máy trạm → Màn hình khách**. Mã máy được chuẩn hóa, lưu trong localStorage `cybrix-client-station` và giữ qua tải lại/đăng xuất; URL hợp lệ được ưu tiên so với cấu hình cũ. Không có mã mặc định PC-08. Mở `/client` không kèm mã máy và chưa có phiên liên kết sẽ vào phòng 3D trước đăng nhập, kể cả trình duyệt từng nhớ máy cũ. Phòng dùng bố trí máy đã lưu, có nhân vật, bàn/ghế/màn hình, đường đi tránh đồ đạc, điều khiển W/A/S/D/mũi tên, E, kéo xoay và thu phóng. Bấm máy trống cho nhân vật tự đi tới; đến nơi mới chuyển sang form của đúng máy. Tìm nhanh và các nút di chuyển hỗ trợ bàn phím/điện thoại; nếu không có Canvas, danh sách dự phòng được ghi rõ. Chọn máy chỉ sửa URL/cấu hình trình duyệt, không xác thực, không đặt chỗ hay mở phiên. Đăng nhập thành công rồi connect mới bắt đầu giờ chơi; khách đã đăng nhập bấm **Bắt đầu sử dụng máy**. API vẫn xác minh máy, ví, phiên và quyền. Phiên liên kết thuộc mã máy khác không được hiển thị như phiên của máy cục bộ và không nhận heartbeat từ màn hình này.

`GET /client/room` cho phép xem trước đăng nhập, giới hạn 120 lần/phút/IP, `Cache-Control: no-store`. Chỉ trả mã/tên khu, kích thước phòng và mã/tên máy, hàng/cột, khả dụng/bảo trì. Không trả ID máy/phiên, người đang chơi, số dư, chat, quan sát camera hay cấu hình nội bộ. `GET /client/room/current` yêu cầu CUSTOMER + `self.read`, cùng dữ liệu hình học nhưng cho phép khách chọn lại máy thuộc phiên của chính mình. Các endpoint ghi vẫn yêu cầu cookie và CSRF, không có endpoint connect công khai. Bộ xem 3D tải trạng thái mỗi 5 giây, giữ nguyên camera/nhân vật khi chỉ đổi trạng thái; máy bị người khác nhận trong lúc đang đi sẽ ngừng chọn. Backend kiểm tra lại khi connect để xử lý cạnh tranh sau thời điểm xem trước. Chuyển động tự động được rút gọn khi người dùng bật giảm chuyển động.

Mở `/client` với tài khoản ADMIN/STAFF cũng hiện phòng 3D trước, không dùng mã máy cũ trong localStorage để bỏ qua chọn chỗ. Sau khi chọn mới hiện hướng dẫn chuyển sang tài khoản khách, cùng nút **Đăng xuất quản lý để đăng nhập khách**; thao tác này chỉ chạy khi người dùng bấm nút và giữ đúng mã máy vừa chọn. Có nút quay lại phòng để chọn máy khác. Chỉ phiên ACTIVE đã liên kết trên server mới được khôi phục trực tiếp khi URL không chỉ định máy.

Heartbeat trình duyệt gửi mỗi 10 giây trên màn hình máy và các trang hội viên trong cùng trình duyệt, chỉ khi phiên ACTIVE gắn đúng mã đã thiết lập. Quá 45 giây không heartbeat là offline. Đây không phải tín hiệu nguồn điện Windows hay đăng nhập hệ điều hành; bộ nhớ trình duyệt là cấu hình tiện dụng, không phải định danh thiết bị đáng tin cậy. Triển khai máy thật cần PC Agent và định danh thiết bị riêng.

Quầy có inbox `/chat` theo phiên, tên khách/máy, số chưa đọc, lọc máy online, phân trang và lịch sử. Có nút thông báo tin chưa đọc trên các trang quản lý khác và đường dẫn chat từ sơ đồ. Khách chỉ đọc được cuộc trò chuyện của mình; gửi tin mới cần đăng nhập đúng phiên ở màn hình máy. Quầy chỉ gửi được khi khách còn kết nối và phiên ACTIVE.

Tại `/floor`, mỗi ô máy có biểu tượng tin nhắn và số chưa đọc của phiên hiện tại, theo chính tài khoản quầy đang xem. Bấm biểu tượng mở `/chat?session=<id>`; đọc tin làm giảm bộ đếm. `GET /floor-plan` trả `notifications.unreadMessages` và `notifications.pendingOrders`; thiếu `chat.manage`/`orders.manage` thì bộ đếm tương ứng bằng 0. Nội dung tin nhắn không đi vào floor API/stream. Tin mới và thao tác đánh dấu đọc làm mới sơ đồ qua SSE chat riêng; sơ đồ cũng tải lại mỗi 5 giây để cập nhật đơn mới và dự phòng mất SSE.

Mở quầy và khách bằng **hai browser context riêng** (ví dụ cửa sổ thường và ẩn danh) vì cùng dùng cookie đăng nhập CyberGuard. Các tab cùng profile chia sẻ cookie.

## Giao diện sử dụng và chat

Màn hình khách đang chơi dùng bố cục theo chiều cao cửa sổ: dải số dư/giờ chơi gọn phía trên, vùng dịch vụ cuộn riêng và nút kết thúc phiên ở chân màn hình. Thời gian đã chơi hiện `HH:mm:ss`. Khi mở chat, phần chào mừng và thẻ hỗ trợ trùng lặp được thu gọn để dành chỗ cho tin nhắn. Giỏ món và bản nháp chat được giữ khi đổi tab trong cùng màn hình, không cam kết giữ bản nháp qua tải lại trang.

Chat ở khách hiển thị **Quầy CYBRIX**; quầy hiển thị đúng máy và tên khách. Tin đến/đi có bong bóng, nhóm ngày và giờ Việt Nam. Ô nhập nằm cố định ở đáy khung; tin nhắn dài chỉ làm vùng lịch sử cuộn, không đẩy ô nhập ra khỏi màn hình ở kích thước đã kiểm tra. **Enter** gửi, **Shift+Enter** xuống dòng; xác nhận bộ gõ IME không tự gửi. Các câu gợi ý chỉ điền bản nháp, không gửi tự động. Đang gửi có chỉ báo; gửi lỗi giữ nội dung và cùng ID để thử lại khi chưa sửa bản nháp. Nhãn **Đã gửi** thể hiện API đã nhận/lưu, không phải xác nhận người nhận đã đọc.

Quầy dùng inbox và khung chat cuộn riêng; trên điện thoại chọn cuộc trò chuyện rồi dùng nút **Cuộc trò chuyện** để quay lại danh sách. Cuộc trò chuyện đang ẩn ở inbox điện thoại hoặc tab Gọi món không được tự đánh dấu đã đọc. Đang xem tin cũ thì tin mới không kéo cuộn xuống; nút **Về tin mới nhất** đưa về cuối. Tại `/chat`, thông báo nổi được thay bằng bộ đếm trong inbox và nút đơn mới ở tiêu đề để tránh che ô soạn tin.

## Đăng nhập và tính giờ

`/auth/login` xác thực bình thường. Sau đó `/client/connect` lấy hồ sơ khách từ user đã đăng nhập, không nhận customerId hoặc quyền từ trình duyệt. Khóa dòng customer rồi station, kiểm tra máy trống/bảo trì, phiên đang mở của tài khoản và giá hiệu lực. Mở phiên mới cần ví dương; dùng cùng công thức tính phí và snapshot giá hiện có. Phiên đã mở tại quầy cho cùng khách/máy được dùng lại. Khác khách hoặc tài khoản đang chơi máy khác thì từ chối. Hai trình duyệt đăng nhập cùng máy/tài khoản đồng thời bị từ chối khi kết nối cũ còn online.

Giao diện khách không có nút bật/tắt mô phỏng. Đóng tab chỉ ngừng heartbeat và **không tự kết thúc phiên hoặc thanh toán**. API disconnect vẫn được giữ cho tương thích; nó chỉ ngắt kết nối, không quyết toán. Khách chọn Đăng xuất & kết thúc phiên để gọi settlement WALLET với idempotency; thiếu tiền chuyển PENDING/DEFERRED, không trừ âm hay trừ một phần. Quầy cũng có thể kết thúc như trước. Hóa đơn và ledger giữ cơ chế chống trừ trùng. Các nguồn IoT/camera vẫn độc lập với thao tác tài chính.

## API

Tiền tố `/api/v1`, cookie + CSRF cho thao tác ghi. Service token không truy cập các route này. Các endpoint `/client/*` cần `self.read` và vai trò CUSTOMER. Endpoint chat dùng `chat.manage` cho quầy hoặc `self.read` + CUSTOMER với điều kiện chủ sở hữu; khách khác nhận 404 khi đoán ID phiên/tin.

| Method | Path | Body / query |
| --- | --- | --- |
| GET | `/client/room` | Công khai: khu, kích thước, mã/tên máy, hàng/cột, available, maintenance; không tạo phiên |
| GET | `/client/room/current` | CUSTOMER: cùng dữ liệu phòng, bổ sung khả dụng để tiếp tục phiên của chính mình |
| GET | `/client/stations` | Danh sách mã máy/khu/khả dụng, không thông tin khách khác |
| GET | `/client/current` | Phiên liên kết với auth session hiện tại hoặc null |
| POST | `/client/connect` | `{stationCode}`; dùng lại phiên hiện có, không tạo trùng |
| POST | `/client/heartbeat` | Cập nhật kết nối; phiên không ACTIVE hoặc đã disconnect trả 409 |
| POST | `/client/disconnect` | Ngắt chat; phản hồi cho biết phiên còn tiếp tục hay không |
| POST | `/client/end` | Idempotency-Key bắt buộc; chỉ quyết toán phiên đã gắn với chính auth session và chủ tài khoản |
| GET | `/chat/conversations` | `page=1`, `limit=20` (tối đa 50), `filter=all/online`; sắp theo hoạt động chat mới nhất |
| GET | `/chat/unread-count` | Tổng tin chưa đọc trong phạm vi của người dùng |
| GET | `/chat/stream` | SSE `chat.updated`, chỉ `{sessionId}` trong phạm vi được phép |
| GET | `/chat/sessions/:id/messages` | `limit=50` (tối đa 100), `before=<message uuid>` để tải trang cũ |
| POST | `/chat/sessions/:id/messages` | `{clientMessageId:<uuid>,content:<1–2000 ký tự sau trim>}` |
| POST | `/chat/sessions/:id/read` | `{messageId}` cuối đã hiển thị; không dùng thời gian hiện tại để đánh dấu nhầm tin chưa tải |

Kết quả lịch sử có `conversation` với `online`, `canSend`, mã máy, tên khách, trạng thái phiên; tin có ID, sequence dạng chuỗi, nội dung, tên/loại người gửi, `mine`, thời gian UTC. Không cho client cung cấp người gửi, vai trò, khách hoặc session khác trong body. Nội dung chỉ là văn bản, React escape khi hiển thị; không hỗ trợ HTML hoặc upload file.

## Lưu trữ, quyền và realtime

- `client_connections` giữ một liên kết cho mỗi gaming session; auth session chỉ gắn một kết nối. Kết nối cũ còn lịch sử nhưng có thể nhả auth binding sau khi phiên kết thúc. Snapshot thông tin khách/máy luôn lấy từ session server.
- Online cần đủ: heartbeat mới, chưa disconnect, auth session chưa revoke/chưa hết hạn tuyệt đối và idle, user ACTIVE/CUSTOMER, gaming session ACTIVE. Khóa/reset mật khẩu hoặc logout làm auth session cũ không còn hợp lệ, nên không tiếp tục chat bằng cookie cũ.
- `chat_messages` append-only. Unique `(senderId,clientMessageId)` chống trùng cả request song song; tái dùng ID với nội dung/phiên khác trả 422. Tối đa 30 tin mỗi người gửi/phút/cuộc trò chuyện, khóa dòng gaming session để thực thi. Nội dung không đi vào audit/system event; audit chỉ giữ ID, loại người gửi và độ dài.
- Chat dùng bus SSE riêng, **không phát nội dung hoặc metadata chat vào stream sơ đồ chung**. Trước phát metadata, server kiểm tra lại auth/role/permission và quyền trên phiên. Mỗi 5 giây kiểm tra lại phiên đăng nhập; revoke thì đóng SSE. History/send luôn xác thực lại qua HTTP.
- Bus nằm trong một tiến trình API. Web tự nối lại SSE và tải dữ liệu từ PostgreSQL; fallback polling 10 giây cho chat, 15 giây cho tổng chưa đọc. Triển khai nhiều API instance cần thêm pub/sub chung để có realtime liên instance.
- Dấu đã đọc lưu riêng mỗi người dùng và phiên. Cursor tăng bằng sequence và `GREATEST`, không bị request đến muộn làm lùi. UI chỉ đánh dấu tới tin đã tải khi đang xem cuối cuộc trò chuyện, không lấy timestamp hiện tại để nuốt tin mới đồng thời.
- Không có tự ngắt tính giờ khi hết ví hoặc mất browser heartbeat; xử lý kết thúc phải được khách hoặc quầy thực hiện rõ ràng. Không hỗ trợ chat khách với khách, tin toàn phòng hoặc tệp đính kèm trong phạm vi này.

## Cài đặt và kiểm thử

Migration `0009_client_chat` thêm bảng chat/kết nối và cấp quyền `chat.manage` cho ADMIN/STAFF hiện có. Catalog seed cũng chứa quyền mới; không seed lại DB đang vận hành. Khởi động lại API và tải lại Web sau migrate để nhận code và quyền mới.

- API: `npm -w apps/api run test:e2e -- --runTestsByPath test/client-chat.e2e-spec.ts test/session-end.e2e-spec.ts test/rbac.e2e-spec.ts`.
- UI: `npm -w apps/web test`.
- Trình duyệt thật: `npm -w apps/web run test:e2e -- client-chat.spec.ts operations.spec.ts`.
- Phòng 3D: `npm -w apps/api run test:e2e -- --runTestsByPath test/client-room.e2e-spec.ts`; `npm -w apps/web test -- --run src/pages/client/ClientPage.test.tsx src/pages/client/room-world.test.ts`; `npm -w apps/web run test:e2e -- client-room.spec.ts`.

API kiểm tra giới hạn quyền, CSRF, IDOR/cursor, phiên khác trình duyệt, số dư/máy bận, concurrency/replay, chữ có HTML, giới hạn gửi, dấu đọc, offline, khóa và kết thúc/thanh toán. Playwright dùng hai context riêng để gửi/nhận SSE, thông báo chưa đọc, tải lại và giữ đúng máy/phiên, xem lịch sử, quyết toán ví, không nhận metadata khách khác và đóng SSE sau khóa tài khoản. Dữ liệu test tách DB dev; không đăng nhập hoặc điều khiển máy Windows thật.

Kết quả ngày 24/11/2026: bộ API chat + kết thúc phiên + RBAC **38/38 đạt**; Web unit **90/90 đạt**; Chromium chat + vận hành hiện có **4/4 đạt**. Kiểm tra bổ sung giữ thời lượng đã chốt không tăng sau khi kết thúc phiên: **12/12 API chat đạt**. Build API/Web đạt; lint không lỗi (6 cảnh báo `any` có sẵn ở hai tệp khác). OpenAPI parse hợp lệ, 11 đường dẫn máy khách/chat và các `$ref` nội bộ hợp lệ. Migration đã áp dụng vào DB dev cục bộ. Ảnh trình duyệt: `tmp/chat-counter.png`, `tmp/chat-client.png`.
