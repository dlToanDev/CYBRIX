# Menu và gọi món tại máy

## Sử dụng

- Quầy: `/menu` quản lý món; `/orders` nhận đơn, cập nhật chế biến/giao món, tìm theo máy hoặc khách và xác nhận thu tiền. Admin và Staff được cấp `menu.manage`, `orders.manage` qua migration `0010_menu_orders` và seed catalog.
- Khách: tab **Gọi món** trong `/client` cho phiên đang hoạt động. `/orders` xem lịch sử của chính mình ở mọi phiên. Hai phía cần browser context riêng như chat vì dùng cookie đăng nhập chung.
- Menu gồm FOOD (Đồ ăn), DRINK (Nước uống), OTHER (Khác). `available=false` hiển thị tạm hết; `active=false` ẩn khỏi menu khách và từ chối đặt. Không xóa món/lịch sử. Giỏ tối đa 30 món khác nhau, mỗi món 1–99 đơn vị; giá mỗi đơn vị 1–1.000.000 VND.
- Mỗi món có một ảnh tùy chọn. Quầy chọn **Thêm món / Sửa món → Chọn ảnh / Thay ảnh**, xem trước rồi **Lưu món**; **Gỡ ảnh** chỉ có hiệu lực khi lưu. Hỗ trợ JPG, PNG, WebP tĩnh tối đa 2 MB và 16 triệu điểm ảnh. Ảnh hỏng hoặc không có ảnh hiển thị biểu tượng danh mục.
- Chuyển tab chat/menu giữ giỏ trong cùng màn hình; tải lại trang sẽ xóa giỏ chưa đặt. Chat đang ẩn không đánh dấu tin mới đã đọc. Đơn đã gửi được lưu trong PostgreSQL.

## Trạng thái và thu tiền

`PENDING → CONFIRMED → PREPARING → READY → SERVED`. Khách chỉ chuyển `PENDING → CANCELLED` cho đơn của mình. Quầy hủy được mọi bước trước SERVED, có lý do. Trạng thái kết thúc không mở lại. Mỗi cập nhật cần `version` hiện tại; khóa dòng đơn và kiểm tra version chống hai nhân viên ghi đè nhau.

Tiền món thu **CASH riêng tại quầy**, chỉ sau SERVED và cần `cashReceivedConfirmed=true`. Chưa hỗ trợ thanh toán món bằng ví/QR, hoàn tiền món, in bếp hoặc tồn kho định lượng. Xác nhận thu khóa dòng, có Idempotency-Key, chỉ ghi audit thu tiền một lần kể cả gửi bằng hai key khác nhau. `paymentStatus` được suy ra: UNPAID, PAID, VOID; không thể xác nhận đơn hủy. Tiền giờ, wallet ledger và các QR hiện có vẫn độc lập với đơn món.

`/dashboard/summary.revenueTodayVnd` gồm khoản tiền giờ đã xác nhận và món đã thu; `serviceRevenueTodayVnd` là phần món riêng, tính theo `paid_at` trong ngày tại APP_TIMEZONE. Không dùng ngày đặt để ghi nhận doanh thu. Trang Analytics phân tích sự kiện vẫn giữ phạm vi trước đó.

Đơn đã đặt tiếp tục được xử lý nếu khách ngắt kết nối hoặc kết thúc phiên. Kết thúc phiên không tự hủy đơn hoặc thu tiền món. Quầy thấy máy, tên khách và phiên gốc để liên hệ khách.

## API

Tiền tố `/api/v1`. Cần cookie người dùng, thao tác ghi cần CSRF. Service token bị từ chối. Customer dùng `self.read` và phải có role CUSTOMER; dữ liệu chỉ thuộc khách đó. Các ID không thuộc phạm vi trả 404.

| Method | Path | Dữ liệu / quyền |
| --- | --- | --- |
| GET | `/menu` | Khách, `menu.manage` hoặc `orders.manage`; trả cả món tạm hết, chỉ active |
| GET | `/menu?includeInactive=true` | `menu.manage`; thêm món đã ẩn |
| POST | `/menu` | `menu.manage`; `{code,name,description?,category,priceVnd,available?,active?,image?}` |
| PATCH | `/menu/:id` | `menu.manage`; các trường như tạo + `version` bắt buộc |
| GET | `/menu/:id/image` | Ảnh WebP nhị phân, cùng quyền xem menu; ảnh món ẩn chỉ `menu.manage` xem được |
| GET | `/orders` | `orders.manage` hoặc khách xem của mình; `status,sessionId,stationId,q,unpaid=true,page=1,limit=20` (tối đa 50); stationId lọc chính xác máy, không bỏ qua quyền sở hữu |
| GET | `/orders/pending-count` | `orders.manage`; `{count}` đơn PENDING |
| GET | `/orders/:id` | Chi tiết đơn trong phạm vi người dùng |
| POST | `/orders` | CUSTOMER + self.read; Idempotency-Key; `{items:[{menuItemId,quantity,expectedPriceVnd}],note?}` |
| PATCH | `/orders/:id/status` | `{status,version,reason?}`; điều kiện vai trò/trạng thái như trên |
| POST | `/orders/:id/confirm-cash` | `orders.manage` + `payments.confirm`; Idempotency-Key; `{cashReceivedConfirmed:true}` |

`code` món trim và uppercase theo `[A-Z0-9-]{2,16}`, tên 1–100 ký tự, mô tả/ghi chú tối đa 500, lý do hủy tối đa 300. Giá và số lượng phải là số nguyên. Các trường nhận dạng, giá tổng, quyền và thuộc tính ngoài DTO bị từ chối.

`image` là data URL base64 `data:image/png;base64,...` (hoặc jpeg/webp), `null` để gỡ, bỏ trường để giữ ảnh cũ. Ảnh và thông tin món được lưu trong cùng giao dịch, kiểm tra version như trước. Danh sách/create/update trả `imageUrl` hoặc null, không trả base64 hay dữ liệu ảnh. Trình duyệt gửi cookie cùng origin khi tải ảnh; endpoint ảnh kiểm tra quyền trước cả phản hồi 304. ETag và query v theo hash nội dung giúp ảnh mới được cập nhật, `Cache-Control: private, no-cache` yêu cầu kiểm tra lại quyền.

Ảnh gốc được giải mã thật bằng Sharp, kiểm tra định dạng và số điểm ảnh, xoay theo EXIF, thu nhỏ tối đa 1200×1200 rồi mã hóa WebP và loại metadata. Ảnh sau xử lý nằm trong PostgreSQL cùng món, không cần thư mục upload hoặc dịch vụ ngoài; backup DB bao gồm ảnh. JSON của riêng `/menu` có giới hạn 3 MB để chứa base64, các route khác giữ giới hạn mặc định. Không nhận URL ngoài, SVG, GIF hay ảnh động. Ảnh không được ghi vào audit/system events. Không thay ảnh snapshot cho đơn: đơn vẫn chỉ lưu tên món/đơn giá/số lượng.

Đơn trả `id,number,code,sessionId,customerName,stationCode,status,note,cancellationReason,totalVnd,paidAt,paidBy,version,createdAt,updatedAt,paymentStatus,paymentMethod,items`. Mỗi item giữ tên món và giá snapshot, số lượng. Tiền JSON là number VND, thời gian UTC ISO 8601. Danh sách mới nhất trước, có tổng số và trang.

## Tính nhất quán và bảo vệ dữ liệu

- Máy/khách lấy từ `client_connections` của chính auth session, không nhận sessionId/customerId từ trình duyệt. Khách phải sở hữu gaming session ACTIVE, kết nối chưa disconnect, heartbeat mới và auth hợp lệ. Một cookie khác của cùng tài khoản không được đặt hộ máy đang kết nối.
- Tạo đơn khóa gaming session giống luồng kết thúc phiên, rồi khóa các món theo UUID đã sắp xếp. Kiểm tra lại kết nối, khả dụng và giá trong cùng giao dịch tạo đơn/audit/idempotency. Giá không khớp `expectedPriceVnd` trả `MENU_PRICE_CHANGED`; món ẩn/hết trả `ITEM_UNAVAILABLE`. Toàn bộ giỏ bị từ chối, không tạo đơn từng phần.
- Unique scope idempotency theo người đặt; request lặp giữ cùng key/body trả lại đơn cũ. Đổi body với key cũ trả 422. Giao diện giữ request/key và khóa sửa giỏ khi mất phản hồi mạng để thử lại cùng đơn. Reload trang không giữ request đang thử lại; nên kiểm tra lịch sử trước khi đặt lại sau khi reload.
- Nội dung tên/mô tả/ghi chú là plain text, React escape; ảnh chỉ tải lên từ thiết bị và được xử lý lại ở máy chủ. Audit tạo đơn chỉ ghi ID phiên, tổng tiền và số loại món; không đưa ghi chú món vào event log.
- Quầy và khách polling đơn mỗi 5 giây; menu mỗi 15 giây. Không phát nội dung đơn vào SSE sơ đồ hoặc chat. Chưa có âm báo/đẩy thông báo hệ điều hành.

## Cài đặt và kiểm thử

```bash
npm run db:migrate
npm -w apps/api run db:seed:menu  # tùy chọn: thêm 9 món mẫu, không sửa tài khoản hay ví
npm -w apps/api run test:e2e -- --runTestsByPath test/menu-orders.e2e-spec.ts test/client-chat.e2e-spec.ts test/session-end.e2e-spec.ts test/rbac.e2e-spec.ts
npm -w apps/web test
npm -w apps/web run test:e2e -- menu-orders.spec.ts client-chat.spec.ts operations.spec.ts
```

Khởi động lại API và tải lại Web sau migrate; không chạy lại seed tài khoản trên DB đang dùng chỉ để cấp quyền mới. Bộ API dùng schema riêng trong DB test; Playwright cũng tách DB dev. Ảnh kiểm tra tại `tmp/menu-client.png`, `tmp/menu-client-mobile.png`, `tmp/orders-counter.png`.

Hỗ trợ ảnh dùng migration `0011_menu_images`; `npm install` tải Sharp khi cập nhật mã nguồn. Không cần seed lại menu hoặc tài khoản, các món cũ mặc định không có ảnh.

Kiểm tra bổ sung tính năng ảnh ngày 24/11/2026: API menu/ảnh + đăng nhập + chat **44/44 đạt**, toàn bộ Web unit **101/101 đạt**, Chromium menu/ảnh + chat **4/4 đạt**. Trình duyệt kiểm tra chọn ảnh, thay ảnh với URL mới, tải lại vẫn còn, máy khách tải được ảnh thật, gỡ ảnh và giữ nguyên luồng gọi món. API kiểm tra ảnh vượt giới hạn, giả định dạng, số điểm ảnh quá lớn, quyền xem món ẩn, ETag và dữ liệu ảnh không nằm trong JSON/audit. Build API/Web đạt, lint không lỗi; migration ảnh đã áp dụng vào DB dev.

Kết quả ngày 24/11/2026: API menu/chat/kết thúc phiên/RBAC **51/51 đạt**; kiểm tra thêm menu + doanh thu/sơ đồ **20/20 đạt** (có trùng ca menu với bộ trước); Web unit **97/97 đạt**; Chromium menu/chat/vận hành **6/6 đạt**, gồm kiểm tra khổ 390px không tràn ngang. Build API/Web đạt, lint không lỗi (6 cảnh báo `any` có sẵn ở tệp khác). OpenAPI parse được, 7 đường dẫn menu/đơn và các tham chiếu nội bộ hợp lệ. Migration `0010_menu_orders` đã áp dụng vào DB dev cục bộ; 9 món mẫu được thêm bằng script riêng, không seed lại tài khoản hoặc ví.
