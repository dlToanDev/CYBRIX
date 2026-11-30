# Thanh toán ngân hàng qua QR

Phạm vi: khách tự tạo QR nạp ví tại trang tài khoản hoặc màn hình máy khách; quầy tạo QR nạp ví và thanh toán khoản phiên chơi đã chốt. Nhân viên xác nhận tiền vào ngân hàng. Chưa có webhook hoặc kiểm tra giao dịch thực tế tự động; không coi thao tác quét mã/ảnh biên lai là bằng chứng đã trả tiền.

## Cài đặt và sử dụng

Áp dụng migration `0008_bank_qr`; khởi động lại API. Admin được cấp thêm quyền `payments.settings.manage` trong migration (seed cũng chứa quyền này). Không cần seed lại DB đang vận hành. Mặc định QR chưa bật, không có tài khoản nhận giả. Admin cấu hình tại `/qr-payments`.

Nạp ví tại Khách hàng → Nạp tiền → Chuyển khoản QR. Kết thúc phiên chọn Chuyển khoản QR để chốt phí ở server rồi tạo QR cho khoản PENDING; cũng có thể tạo/mở lại tại danh sách khoản chờ trên trang Phiên chơi. Danh sách `/qr-payments` lưu trạng thái, số tiền, khách/máy và mã đối soát; hỗ trợ phân trang và mở lại.

Khách bấm **Nạp tiền** ở thẻ Số dư ví trên trang tài khoản hoặc ở thanh thao tác `/client`, chọn số tiền rồi tạo QR. Không cần đang có phiên chơi hoặc có sẵn tiền trong ví. Đóng hộp/tải lại trang không hủy yêu cầu: bấm Nạp tiền và chọn lại trong Yêu cầu nạp gần đây. Chi tiết QR cập nhật mỗi 5 giây khi chờ; khi quầy xác nhận, giao diện làm mới số dư, lịch sử ví và trạng thái máy khách. Tiền nạp vào ví của tài khoản, không buộc vào một máy cụ thể và không tự mở phiên hoặc điều khiển nguồn máy.

Quản lý vẫn phải bật cấu hình ngân hàng nhận tiền thật tại Thanh toán QR. Tính năng không tự xác minh chuyển khoản ngân hàng. Nếu QR chưa bật, khách nhận hướng dẫn liên hệ quầy; không tạo yêu cầu hoặc cộng tiền giả. Migration `0013_customer_topups` bổ sung index lịch sử theo khách, không cấp quyền quản lý thanh toán cho khách.

QR chứa BIN ngân hàng, số tài khoản (chuỗi, giữ số 0 đầu), VND, số tiền và nội dung `CG` + 20 ký tự hex. Tên chủ tài khoản hiển thị bên cạnh mã; người trả cần kiểm tra tên người nhận do ứng dụng ngân hàng hiển thị. QR chưa được xác minh qua chuyển khoản thật trong quá trình kiểm thử.

Thư viện `vietqr@1.2.0` tạo payload/ảnh PNG ngay trên máy chủ, không gửi tài khoản hoặc mã chuyển khoản sang dịch vụ ảnh. Theo [tài liệu VietQR hiện hành](https://www.vietqr.io/generate), thư viện hỗ trợ tạo offline và API generate cũ ngừng từ 01/01/2027. Cấu hình chỉ chấp nhận BIN trong danh sách ngân hàng đi kèm SDK; cần cập nhật SDK khi danh sách thay đổi.

## API

Tiền tố `/api/v1`. Cookie đăng nhập và CSRF bắt buộc với thao tác ghi; service token và khách hàng không có quyền truy cập các endpoint QR tại quầy.

| Method/path | Quyền | Nội dung |
| --- | --- | --- |
| GET `/qr-payments/banks` | payments.confirm | Danh sách BIN/tên ngân hàng cục bộ |
| GET `/qr-payments/settings` | payments.confirm | Cấu hình nhận tiền, `Cache-Control: no-store` |
| PUT `/qr-payments/settings` | payments.settings.manage | `{enabled,bankBin,accountNumber,accountName,version}`; version 0 khi chưa cấu hình, stale trả 409 |
| POST `/qr-payments/top-ups/:customerId` | wallet.topup | `{amountVnd}` 1.000–10.000.000; bắt buộc Idempotency-Key; 201 |
| POST `/qr-payments/payments/:paymentId` | payments.confirm | Tạo/reuse QR khoản PENDING, tiền lấy từ payment; bắt buộc Idempotency-Key; 201 |
| GET `/qr-payments` | payments.confirm | `status=PENDING/CONFIRMED/CANCELLED`, `page`, `limit` 1–100 (mặc định 15) |
| GET `/qr-payments/:id` | payments.confirm | Thông tin, `canPay`, PNG data URL, payload; no-store |
| POST `/qr-payments/:id/confirm` | payments.confirm | `{transferReceivedConfirmed:true,bankReference}`; bắt buộc Idempotency-Key; 200 |
| POST `/qr-payments/:id/cancel` | payments.confirm | Hủy yêu cầu chưa xác nhận; 200; không hoàn tiền |
| GET `/me/top-ups` | self.read + CUSTOMER | Chỉ yêu cầu TOP_UP của chính tài khoản; `status`, `page`, `limit` như danh sách QR; no-store |
| POST `/me/top-ups` | self.read + CUSTOMER | `{amountVnd}`; bắt buộc Idempotency-Key; khách lấy từ phiên đăng nhập, không nhận customerId; 201 |
| GET `/me/top-ups/:id` | self.read + CUSTOMER | Mở lại QR và trạng thái yêu cầu của chính khách; no-store; khách khác hoặc loại SESSION trả 404 |

`bankReference` được trim/viết hoa (3–100 ký tự ASCII chữ/số, dấu cách hoặc `._:/-`). DB unique ngăn dùng lại cho giao dịch QR khác. Nhân viên chịu trách nhiệm đối chiếu số tiền, tài khoản và nội dung giao dịch thật. Chưa có cơ chế kiểm tra mã ngân hàng bị nhập khác định dạng hoặc khai báo sai với phía ngân hàng.

## Tính nhất quán

- Tạo QR không ghi sổ cái hoặc xác nhận payment. Snapshot ngân hàng trong từng yêu cầu giữ nguyên khi Admin sửa/tắt cấu hình; tắt chỉ ngừng tạo yêu cầu mới.
- Tạo nạp ví dùng idempotency cùng transaction; yêu cầu cùng key nhưng khác tiền/khách bị từ chối. QR hóa đơn khóa payment và chỉ có một yêu cầu PENDING mỗi payment, kể cả tạo bằng key khác.
- Tự nạp dùng namespace idempotency riêng theo user; key của khách khác không làm phát lại dữ liệu người đó. Khóa dòng customer để các tab/key khác nhau dùng lại cùng yêu cầu do khách tạo, cùng số tiền và còn PENDING. Sau khi xác nhận/hủy, cùng số tiền sẽ tạo lượt mới. Khách chỉ tạo/xem yêu cầu của mình, không có API tự xác nhận hoặc tự hủy chuyển khoản.
- Xác nhận khóa payment (nếu có), rồi khóa QR. Nạp tiền, ledger append-only, audit và trạng thái CONFIRMED cùng transaction. Replay đúng mã ngân hàng không ghi thêm tiền; mã khác trả 409.
- CASH và QR tranh chấp cùng payment lock. CASH thắng sẽ hủy QR chờ; QR thắng thì xác nhận CASH tiếp theo phát lại kết quả đã lưu, giữ phương thức BANK_QR.
- Hủy và xác nhận tranh chấp khóa QR. Hủy không chặn chuyển khoản thật vào ngân hàng; khoản đã chuyển vào yêu cầu hủy phải đối soát riêng. Khoản CONFIRMED không thể hủy tại endpoint này.
- Không đặt hạn hết hiệu lực tự động: người chuyển vẫn có thể dùng ảnh QR đã tải. Đóng cửa sổ chỉ đóng UI; yêu cầu còn ở danh sách quản lý.
- Audit cấu hình chỉ ghi ngân hàng, phiên bản và 4 ký tự cuối tài khoản. Log tài chính dùng sự kiện TOP_UP_CONFIRMED/PAYMENT_CONFIRMED và phương thức BANK_QR như các luồng cũ.

## Kiểm thử

`apps/api/test/qr-payments.e2e-spec.ts`: cấu hình/quyền/CSRF, replay và race, tạo chưa cộng tiền, giữ số 0 đầu/snapshot, trùng mã ngân hàng rollback, lỗi sau ledger rollback, hủy, CASH vs QR, và payload/CRC trùng fixture công bố của VietQR. `apps/web/src/pages/payments/QrPayments.test.tsx`: tạo QR, xác nhận/hủy, mở lại và cấu hình theo quyền. `apps/web/e2e/qr-payments.spec.ts`: thao tác Chromium qua API thật trên DB test cho nạp ví và phiên khách vãng lai. Không chuyển tiền thật.

Tự nạp tại máy: `apps/api/test/customer-top-ups.e2e-spec.ts` kiểm tra quyền, CSRF/IDOR, số tiền, ví 0, QR chưa cấu hình, scope loại TOP_UP, pagination, replay/race, xác nhận một lần và tài khoản bị khóa. `apps/web/src/pages/payments/CustomerTopUp.test.tsx` kiểm tra tạo/mở lại, retry khi mất kết quả, cập nhật ví và ẩn thao tác quầy. `apps/web/e2e/customer-top-ups.spec.ts` dùng hai context thật: khách ví 0 tạo QR, tải lại/mở lại, quầy duyệt, số dư cập nhật, mở phiên chơi rồi nạp tiếp trên máy, kiểm tra kích thước điện thoại. Tài khoản ngân hàng kiểm thử chỉ được cấu hình trong schema test.

Kết quả kiểm tra ngày 23/11/2026:

- API e2e QR + top-up + kết thúc phiên + RBAC: **55/55 đạt**.
- Web unit: **83/83 đạt**; Chromium QR + nghiệp vụ hiện có: **4/4 đạt**.
- OpenCV giải mã độc lập ảnh QR PNG 490×490: payload 133 ký tự khớp hoàn toàn với payload server; không phải xác minh nhận tiền qua ngân hàng.
- Build API/Web và lint đạt (lint còn 6 cảnh báo `any` có sẵn). OpenAPI parse được, 8 đường dẫn QR và toàn bộ local `$ref` hợp lệ.
- Kiểm tra TypeScript mở rộng gồm cả test bằng `npx tsc -p apps/api/tsconfig.json --noEmit --incremental false` còn 2 lỗi TS2345 có sẵn ở `test/automation.e2e-spec.ts:38` và `test/seat-observations.e2e-spec.ts:30` (`unknown` truyền vào `.send`). Hai tệp này không thay đổi trong phần QR; production build không bao gồm test.
- Migration `0008_bank_qr` đã áp dụng DB phát triển cục bộ. Không cấu hình tài khoản nhận tiền giả vào DB này.
