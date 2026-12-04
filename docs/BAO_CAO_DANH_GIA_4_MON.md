# Báo cáo đánh giá chi tiết 4 học phần — CyberGuard / CYBRIX

**Ngày kiểm tra:** 04/12/2026, múi giờ Việt Nam.  
**Phạm vi:** mã nguồn, cấu hình, dữ liệu, tài liệu và kiểm thử trong workspace hiện tại, bao gồm các thay đổi analytics chưa commit đã có trước lần đánh giá này.  
**Mục đích:** trả lời “4 môn đã ổn chưa?”, chỉ rõ từng môn làm gì, đã chứng minh được gì và cần hoàn thiện gì trước khi nộp/bảo vệ.

## 1. Kết luận trước khi đọc chi tiết

**Dự án đã có nền tảng và sản phẩm cho cả 4 môn, nhưng chưa nên chốt “4/4 môn hoàn tất”.** Phân tích dữ liệu và JavaScript có kết quả kiểm thử tốt; Web có nghiệp vụ khá đầy đủ nhưng bộ kiểm thử tổng chưa xanh; Xử lý ảnh còn thiếu thực nghiệm mô hình trên video thật theo yêu cầu của chính dự án.

| Học phần | Đánh giá hiện tại | Điểm đã có bằng chứng | Việc cần làm để chốt |
|---|---|---|---|
| Phát triển phần mềm Web an toàn | Gần hoàn thiện về chức năng; chưa chốt nghiệm thu | Web/API chạy build; nhiều cơ chế bảo mật; 311/312 test API E2E đạt | Sửa tính độc lập dữ liệu test, sửa demo trình duyệt, xử lý/đánh giá dependency và đồng bộ tài liệu bảo mật |
| Xử lý ảnh | Pipeline và demo mô phỏng đã có; thực nghiệm thật chưa hoàn thành | 69 test đạt, 1 bỏ qua; có ROI, tracker, publisher, evaluator | Video được phép sử dụng, nhãn độc lập, weights YOLO, kết quả baseline/smoothing và tốc độ suy luận thật |
| Phân tích và trực quan hóa dữ liệu | Khá đầy đủ trong phạm vi dữ liệu mô phỏng | 30 test đạt; 5 luật; dashboard; số liệu tính lại khớp web | Bổ sung kiểm thử analytics vào CI; trình bày đúng giới hạn synthetic và cách đánh giá ML |
| Ngôn ngữ kịch bản JavaScript | Phần triển khai và kiểm thử khá tốt; báo cáo cần sửa | 56 test đạt; 11 lệnh CLI; retry, checkpoint, lock, lịch sử | Sửa tên lệnh và mô tả bộ nhớ trong báo cáo; bổ sung demo backup/restore nếu muốn khẳng định vận hành thực tế |

Đánh giá này dựa trên yêu cầu và bằng chứng trong repository. Không quy đổi thành điểm số hoặc phần trăm hoàn thành vì chưa có thang chấm riêng của giảng viên.

## 2. Hệ thống liên kết 4 môn như thế nào?

CyberGuard là hệ thống quản lý phòng máy: quản lý khách, máy, phiên chơi, ví, thanh toán và giám sát sự kiện. Bốn học phần sử dụng chung bối cảnh nhưng có đóng góp riêng.

```mermaid
flowchart TD
    W[Web và API: khách, máy, phiên, ví] --> L[Nhật ký sự kiện]
    V[Python Vision: video, phát hiện người, ROI] --> O[Quan sát ghế]
    O --> W
    L --> J[JavaScript: thu thập, chuẩn hóa, chạy tác vụ]
    J --> A[Python Analytics: chất lượng dữ liệu, EDA, luật, đánh giá]
    A --> C[Cảnh báo và bằng chứng]
    C --> W
```

| Thành phần | Đường dẫn | Vai trò học thuật chính |
|---|---|---|
| API NestJS, Prisma, PostgreSQL | [`apps/api`](../apps/api/) | Xác thực, phân quyền, giao dịch, tính nhất quán, API an toàn |
| Web React, TypeScript, Vite | [`apps/web`](../apps/web/) | Giao diện nghiệp vụ, dashboard, luồng người dùng |
| Python Vision | [`services/image-processing`](../services/image-processing/) | Xử lý khung hình, phát hiện người, ánh xạ ghế, đánh giá |
| Python Analytics | [`services/data-analytics`](../services/data-analytics/) | ETL, đặc trưng, EDA, phát hiện và đo chất lượng |
| JavaScript CLI | [`scripts/src`](../scripts/src/) | Tự động hóa, I/O bất đồng bộ, phục hồi và lập lịch |
| Hợp đồng dùng chung | [`packages/shared-contracts`](../packages/shared-contracts/) | Schema sự kiện, quyền, ngưỡng luật và fixture đối chiếu |

Camera chỉ cung cấp quan sát ghế; API quyết định nghiệp vụ phiên và tiền. Cảnh báo là dấu hiệu cần kiểm tra. Ghế `EMPTY` hoặc `UNKNOWN` không tự động kết thúc phiên chơi.

## 3. Kết quả kiểm tra trực tiếp ngày 04/12/2026

### 3.1. Kết quả mới, không lấy số tổng kết cũ làm kết quả hiện tại

| Phép kiểm tra | Kết quả thực tế | Diễn giải |
|---|---|---|
| API unit — phần API trong `npm test` | 9 suite, 54 test đạt | Các hàm và quy tắc được unit test đang đạt |
| Web unit — phần Web trong `npm test` | 35 file, 159 test đạt | Bao gồm các thay đổi dashboard/biểu đồ hiện có |
| `node --test scripts/test` | 56 đạt, 0 lỗi | Bao gồm phần tự động hóa và test IoT hiện có trong thư mục scripts |
| `npm -w apps/api run test:e2e` | 36 suite đạt, 1 suite lỗi; 311 đạt, 1 lỗi | Bộ tổng API chưa đạt hoàn toàn |
| Chạy riêng `test/idor.e2e-spec.ts` trên schema mới | 8/8 đạt | Củng cố nhận định test lỗi phụ thuộc dữ liệu giữa các suite |
| Pytest riêng Vision | 69 đạt, 1 bỏ qua | Test real-model tùy chọn bị bỏ qua, không phải đã đạt |
| Pytest riêng Analytics | 30 đạt, 4 cảnh báo deprecation | Không có test lỗi trong lần chạy này |
| Playwright `demo-cross-subject.spec.ts` | 1 lỗi | Dừng ở bộ chọn trường mật khẩu trước khi chạy được nghiệp vụ |
| `npm run build` | Thành công | Vite cảnh báo bundle chính lớn hơn 500 kB; build không thất bại |
| `npx eslint apps packages scripts infra` | 12 lỗi, 6 cảnh báo | Lỗi nằm ở 2 script CommonJS phụ trợ; đây là phạm vi lint đã chạy, không phải toàn bộ `npm run lint` |
| `npm audit --omit=dev --json` | 18 mục dependency bị báo: 9 high, 9 moderate | Không có critical; số đếm không đồng nghĩa 18 đường khai thác độc lập trong ứng dụng |
| Tính lại dữ liệu thực nghiệm Analytics bằng Python | Khớp artifact Web | SHA-256 dataset, kết quả luật và Isolation Forest đều khớp |

Bằng chứng mới được lưu ở [`00-overview/reports/2026-12-04-four-subjects/`](00-overview/reports/2026-12-04-four-subjects/), tóm tắt máy đọc được tại [`verification-summary.json`](00-overview/reports/2026-12-04-four-subjects/verification-summary.json).

### 3.2. Phạm vi kiểm chứng cần hiểu đúng

- Chạy API E2E trên schema tạm trong `cyberguard_test`; Playwright sử dụng schema test `e2e_web`. Không dùng database phát triển làm dữ liệu kiểm thử nghiệp vụ.
- Môi trường mặc định chặn socket localhost và truy cập mạng. Các test cần HTTP/DB được chạy lại với quyền thực thi phù hợp; dependency Python được cài trong virtualenv tạm ở `/tmp`.
- Hai bộ Python được chạy riêng. Lệnh gom cả hai ban đầu gặp trùng tên module `test_evaluate`; đây là vấn đề cách thu thập test khi chạy chung, không phải kết luận pipeline nghiệp vụ bị lỗi.
- Chưa chạy toàn bộ bộ Playwright; chỉ chạy kịch bản liên môn. Chưa đo lại tải, FPS YOLO, camera RTSP thật, chuyển khoản ngân hàng thật hoặc khôi phục database từ bản backup.
- Không cộng các test trùng phạm vi, chẳng hạn 8 test IDOR chạy riêng, để tạo một “tổng số test đạt” gây hiểu nhầm.

## 4. Môn 1 — Phát triển phần mềm Web an toàn

### 4.1. Môn này đang giải quyết việc gì?

Xây dựng ứng dụng quản lý phòng máy có nghiệp vụ thực tế và kiểm soát truy cập. Phần quan trọng của môn là dữ liệu và tiền phải nhất quán, người dùng chỉ được làm đúng quyền, và thao tác nhạy cảm có dấu vết kiểm tra.

### 4.2. Chức năng đã hiện diện trong mã nguồn

| Nhóm | Nội dung đã có | Nơi đối chiếu |
|---|---|---|
| Danh tính và tài khoản | Đăng nhập/đăng xuất, đổi/đặt lại mật khẩu, khóa/mở tài khoản, vai trò Admin/Staff/Customer | [`auth`](../apps/api/src/modules/auth/), [`users`](../apps/api/src/modules/users/), [`customer-accounts.service.ts`](../apps/api/src/modules/customers/customer-accounts.service.ts) |
| Phòng máy | Khu, máy, ghế, bảo trì, bố trí sơ đồ | [`stations`](../apps/api/src/modules/stations/), [`zones`](../apps/api/src/modules/zones/), [`floor`](../apps/api/src/modules/floor/) |
| Phiên và tính phí | Mở phiên, chốt giá, kết thúc, tính tiền và thanh toán | [`sessions`](../apps/api/src/modules/sessions/), [`billing.ts`](../apps/api/src/modules/billing/billing.ts) |
| Khách và ví | Hồ sơ, tài khoản chơi, nạp ví, lịch sử, kiểm tra CCCD theo định dạng | [`customers`](../apps/api/src/modules/customers/), [`wallet`](../apps/api/src/modules/wallet/) |
| Thanh toán QR | Cấu hình tài khoản, tạo yêu cầu, xác nhận tại quầy, chống xác nhận lặp | [`payments`](../apps/api/src/modules/payments/), [thiết kế QR](api/bank-qr.md) |
| Dịch vụ tại máy | Màn hình khách, heartbeat, chat, menu, gọi món và thông báo | [`chat`](../apps/api/src/modules/chat/), [`orders`](../apps/api/src/modules/orders/), [`announcements`](../apps/api/src/modules/announcements/) |
| Theo dõi | Nhật ký hệ thống, audit, quan sát ghế, cảnh báo, dashboard | [`events`](../apps/api/src/modules/events/), [`audit`](../apps/api/src/modules/audit/), [`alerts`](../apps/api/src/modules/alerts/) |

Đây là phạm vi đã có implementation và test liên quan, không có nghĩa mọi nhánh giao diện đã được chạy thủ công trong lần đánh giá này.

### 4.3. Các cơ chế bảo mật đáng trình bày

1. **Xác thực:** mật khẩu băm Argon2; phiên lưu phía server; hỗ trợ hết hạn/thu hồi và khóa tạm khi đăng nhập sai.
2. **Phân quyền:** guard kiểm tra permission người dùng và scope service token. Khách chỉ truy cập dữ liệu được phép, có test IDOR.
3. **CSRF và cookie:** request ghi bằng cookie cần `X-CSRF-Token` khớp phiên; cookie phiên có `HttpOnly`, `SameSite=Lax`, cờ `Secure` theo cấu hình.
4. **Kiểm tra đầu vào:** validation, schema, xử lý lỗi và request ID. Cấu hình HTTP có Helmet, CORS và tùy chọn cưỡng chế HTTPS.
5. **Giao dịch tiền:** VND nguyên, snapshot giá, transaction, khóa/constraint và idempotency để tránh cộng/trừ lặp khi request được gửi lại hoặc chạy đồng thời.
6. **Truy vết:** sự kiện nghiệp vụ, audit và kiểm soát dữ liệu nhạy cảm trong log.

Mã nguồn kiểm chứng trực tiếp: [`guards`](../apps/api/src/common/guards/), [`cookies.ts`](../apps/api/src/modules/auth/cookies.ts), [`app.setup.ts`](../apps/api/src/app.setup.ts), [`idempotency.ts`](../apps/api/src/common/util/idempotency.ts), [`settlement.service.ts`](../apps/api/src/modules/sessions/settlement.service.ts).

Scope đang dùng ở các endpoint được kiểm tra là `seat:observe` cho quan sát ghế và `anomaly:write` cho bất thường. Không dùng các tên scope khác trong báo cáo nếu chưa đối chiếu controller.

### 4.4. Những điểm chưa ổn và ảnh hưởng

**A. Bộ API tổng có một test lỗi.** [`idor.e2e-spec.ts`](../apps/api/test/idor.e2e-spec.ts) kỳ vọng phiên vừa tạo nằm ở `items[0]` của `/me/sessions`. Thực tế nhận một phiên khác của khách đó, có trạng thái `ENDED` nhưng tổng tiền/payment là `null`. Chạy riêng file trên schema mới đạt cả 8 test.

Mã `/me/sessions` lọc theo khách và sắp xếp `startedAt` giảm dần. Test lại sửa `startedAt` của phiên cần kiểm tra lùi một giờ; các suite dùng chung schema và helper dọn máy giữ lại lịch sử. Đây là bằng chứng phù hợp với lỗi cô lập dữ liệu/giả định thứ tự của test. **Chưa có bằng chứng từ lỗi này để kết luận khách đọc được dữ liệu người khác.** Nên tạo khách riêng cho test hoặc tìm đúng ID cần xác minh trong kết quả/phân trang, đồng thời vẫn kiểm tra quyền sở hữu.

**B. Demo trình duyệt chưa chạy qua đăng nhập.** Tại [`demo-cross-subject.spec.ts`](../apps/web/e2e/demo-cross-subject.spec.ts), `getByLabel('Mật khẩu')` khớp cả input “Mật khẩu” và nút “Hiện mật khẩu”, gây strict mode violation. Hướng sửa là dùng label khớp chính xác hoặc locator input rõ ràng, kiểm tra các chỗ tương tự, rồi chạy lại toàn kịch bản. Chưa thể lấy lỗi này làm kết luận chức năng đăng nhập hỏng; điều đã xác minh là test demo đang hỏng.

**C. Dependency chưa đạt trạng thái sạch cảnh báo.** Audit hiện tại có 9 high và 9 moderate, liên quan nhiều nhánh như Nest/Express, Prisma, router và thư viện khác. Cần đọc advisory, xác định đường sử dụng, cập nhật có kiểm soát và chạy lại regression; không chỉ dựa vào việc có validation để tuyên bố mọi cảnh báo đã được vô hiệu hóa. Chi tiết ở [`npm-audit.json`](00-overview/reports/2026-12-04-four-subjects/npm-audit.json).

**D. Tài liệu bảo mật cũ có chỗ lệch mã nguồn.** Báo cáo/threat model mô tả cookie có tiền tố `__Host-`, nhưng code hiện dùng `cg_sid` và `cg_csrf`. Báo cáo cũ cũng nói mọi JSON bị giới hạn `1mb`; code hiện có parser riêng `3mb` cho `/api/v1/menu` phục vụ ảnh base64, còn các route khác dùng parser mặc định của Nest. Cần sửa mô tả theo cấu hình thực tế.

### 4.5. Phần demo nên chuẩn bị và mức sẵn sàng

Demo nên thể hiện: Staff mở phiên và nạp ví; gửi lại yêu cầu với cùng idempotency key không cộng tiền hai lần; hai yêu cầu kết thúc phiên không trừ hai lần; Staff sửa giá bị từ chối; Customer xem giao dịch người khác bị từ chối; audit ghi thao tác.

**Kết luận môn Web:** có đủ chiều sâu để trình bày đồ án, nhưng cần bộ API tổng và demo liên môn đạt lại, xử lý tồn đọng bảo mật/tài liệu rồi mới chốt nghiệm thu. Sản phẩm hiện chưa có PC Agent khóa Windows, chưa có xác nhận giao dịch ngân hàng tự động, và chưa kiểm chứng triển khai HTTPS thực tế ở production.

## 5. Môn 2 — Xử lý ảnh

### 5.1. Bài toán và pipeline đã làm

Bài toán là quan sát từng vị trí ghế, không nhận diện danh tính. Đầu ra gồm `OCCUPIED`, `EMPTY`, `UNKNOWN`, thời gian, độ tin cậy và nguồn dữ liệu.

| Bước | Nội dung implementation | Mã nguồn |
|---|---|---|
| Cấu hình | Camera, FPS xử lý, kích thước khung, ROI và ngưỡng được validation | [`config.py`](../services/image-processing/cyberguard_vision/config.py) |
| Đọc nguồn | File video/RTSP, lấy mẫu, xử lý mất frame và reconnect | [`frames.py`](../services/image-processing/cyberguard_vision/frames.py) |
| Detector | Adapter YOLO chỉ lấy lớp person; FakeDetector cho mô phỏng | [`detector.py`](../services/image-processing/cyberguard_vision/detector.py) |
| Hình học | Foot-point, polygon ROI, xử lý ứng viên chồng lấn | [`roi.py`](../services/image-processing/cyberguard_vision/roi.py) |
| Theo thời gian | Cửa sổ quan sát, hysteresis, chuyển trạng thái và heartbeat | [`tracker.py`](../services/image-processing/cyberguard_vision/tracker.py) |
| Gửi dữ liệu | Schema, batch, retry, spool, acknowledgement và chống gửi trùng | [`publisher.py`](../services/image-processing/cyberguard_vision/publisher.py) |
| Đánh giá | Nhãn interval, split theo video, confusion, P/R/F1, coverage | [`evaluate.py`](../services/image-processing/cyberguard_vision/evaluate.py) |

Khi mất thông tin, giữ nguyên nguyên tắc `UNKNOWN` khác `EMPTY`. Theo cấu hình mặc định hiện tại, ngưỡng không có frame dùng được là **5 giây**, không phải 3 giây như một đoạn trong báo cáo cũ. Camera stale ở API là cơ chế riêng.

### 5.2. Đã chứng minh được gì?

Lần chạy mới có **69 passed, 1 skipped**. Các test kiểm tra logic geometry, ROI, tracker, mất khung hình, xử lý video mô phỏng, hợp đồng event, publisher, spool và evaluator. Test tùy chọn với mô hình thật không được chạy vì không cấp weights local.

Repository có benchmark video grayscale tự sinh với **FakeDetector**. Các số dưới đây lấy từ [báo cáo đánh giá đã lưu](subjects/02-image-processing/evaluation.md); lần đánh giá này không đo lại benchmark đó:

| Chỉ tiêu synthetic | Không smoothing | Có smoothing |
|---|---:|---:|
| OCCUPIED precision | 0,8500 | 0,5556 |
| OCCUPIED recall | 0,8500 | 0,7500 |
| OCCUPIED F1 | 0,8500 | 0,6383 |
| EMPTY F1 | 0,9483 | 0,8440 |
| UNKNOWN rate | 2,5% | 2,5% |
| Coverage | 97,5% | 97,5% |
| Số lần đổi trạng thái | 26 | 9 |

Smoothing giảm số lần đổi trạng thái nhưng **F1 giảm trên fixture này**. Đây là đánh đổi giữa ổn định và trễ chuyển trạng thái, chưa phải bằng chứng cải thiện độ chính xác detector. Khi thuyết trình phải giải thích cả hai mặt.

### 5.3. Vì sao môn này chưa thể chốt hoàn thành?

[`Task 3.8`](phases/phase-3-image-processing/task-3.8-danh-gia-mo-hinh.md) vẫn là `IN_PROGRESS` và yêu cầu thu video có đồng ý, gán nhãn, chạy đánh giá thật. [`evaluation.md`](subjects/02-image-processing/evaluation.md) cũng ghi rõ real-model evaluation chưa hoàn thành. Trong môi trường kiểm tra hiện tại không có `ultralytics`; chưa cấp model/dataset thật cho lần chạy.

Những bằng chứng còn thiếu gồm:

1. Video có nguồn và quyền sử dụng rõ ràng, có người thực tế và các tình huống khó của bài toán.
2. Nhãn theo từng ghế/khoảng thời gian; train/test tách theo video, tốt hơn theo buổi quay hoặc camera; không chỉnh ngưỡng trên test.
3. Chạy YOLO với weights/version cụ thể, lưu cấu hình, dự đoán và metadata đầy đủ.
4. So sánh baseline/smoothing trên cùng test set, báo cáo P/R/F1, confusion, UNKNOWN và coverage.
5. Đo FPS, latency và lỗi trên thiết bị chạy thật; xác minh người đi ngang, đứng sau ghế, che khuất, ghế kề nhau, khung đen và thay đổi độ phân giải.

**Điểm cần sửa gấp trong báo cáo:** [`report.md`](subjects/02-image-processing/report.md) dùng throughput FakeDetector khoảng 1.683/703 FPS để suy ra “dư thừa năng lực cho 20+ camera”. Chưa có phép đo YOLO hoặc benchmark đa camera hỗ trợ khẳng định đó. Bản Word hiện tại cũng chứa đoạn “20+”, trong khi kiểm tra nội dung không thấy nhãn `SIMULATED`/`FakeDetector`. Cần sửa trước khi nộp để tránh trình bày sai nguồn số liệu.

### 5.4. Demo và mức sẵn sàng

Có thể dùng `npm run demo:vision` để trình bày luồng mô phỏng và `npm run demo:vision -- --live` theo [README Vision](../services/image-processing/README.md) khi đã chuẩn bị API/token. Phải hiển thị rõ nguồn mô phỏng và giải thích rằng demo này kiểm tra pipeline, chưa chứng minh detector hoạt động trên phòng máy thật.

**Kết luận môn Xử lý ảnh:** đủ nền tảng code và công cụ để tiếp tục thực nghiệm, chưa đủ bằng chứng để tuyên bố hoàn tất yêu cầu nhận diện/đánh giá thật. Đây là khoảng thiếu lớn nhất của 4 môn. Nếu chỉ bảo vệ demo mô phỏng, cần thống nhất phạm vi đó với yêu cầu giảng viên.

## 6. Môn 3 — Phân tích và trực quan hóa dữ liệu

### 6.1. Dữ liệu và quy trình đã có

Pipeline gồm sinh dữ liệu có nhãn → nạp/chuẩn hóa → kiểm tra chất lượng → trích đặc trưng → EDA → chạy luật → đánh giá → công bố dashboard/cảnh báo. Có phần mở rộng Isolation Forest.

| Hạng mục | Hiện trạng và bằng chứng |
|---|---|
| Dataset | [`events.jsonl`](../datasets/synthetic/events.jsonl): 1.000 event, 1.000 ID duy nhất, tất cả nguồn `SIMULATED` |
| Nhãn | [`labels.csv`](../datasets/synthetic/labels.csv): 1.000 dòng, dùng event ID liên kết nhãn và scenario |
| Chất lượng | [`quality.json`](subjects/03-data-analytics/results/quality.json): 0 timestamp lỗi, 0 event type lạ, 0 duplicate bị loại |
| Thiếu dữ liệu | `entity_type`: 727; `entity_id`: 725; `request_id`: 16. Cần giải thích tính tùy chọn theo loại event, không gọi toàn bộ dataset “không thiếu dữ liệu” |
| Luật | 5 nhóm định nghĩa trong [`rules.json`](../packages/shared-contracts/rules.json), có test đối chiếu fixture dùng chung JS/Python |
| Notebook | EDA, đánh giá luật và Isolation Forest trong [`notebooks`](../services/data-analytics/notebooks/) |
| Dashboard vận hành | `/analytics` lấy dữ liệu database qua API; có bộ lọc và biểu đồ theo thời gian, event, severity, nguồn |
| Thực nghiệm tương tác | `/analytics/experiments` đọc artifact synthetic, có bảng/biểu đồ, heatmap và thử ngưỡng đăng nhập sai |
| Xử lý cảnh báo | `/security`: xem evidence, điều tra, giải quyết hoặc đánh dấu false positive |

### 6.2. Kết quả 5 luật đã tính lại

Lần này chạy lại `cyberguard_analytics.web_demo` ra tệp tạm, không ghi đè dữ liệu đang dùng. Hash dataset, baseline và Isolation Forest đều khớp [`experiment.json`](../apps/web/public/analytics/experiment.json). Kết quả mới được lưu tại [`analytics-metrics.json`](00-overview/reports/2026-12-04-four-subjects/analytics-metrics.json).

| Luật | Ngưỡng nghiệp vụ | TP | FP | FN | Precision | Recall | F1 |
|---|---|---:|---:|---:|---:|---:|---:|
| `failed_login_burst` | ≥ 5 login sai / 300 giây, nhóm tài khoản hoặc username + IP | 4 | 0 | 0 | 1,0000 | 1,0000 | 1,0000 |
| `access_denied_burst` | ≥ 3 lần từ chối / 60 giây theo actor | 4 | 0 | 0 | 1,0000 | 1,0000 | 1,0000 |
| `off_hours_sensitive_change` | Đổi giá/quyền ngoài khoảng 07:00–23:00 Việt Nam | 7 | 0 | 0 | 1,0000 | 1,0000 | 1,0000 |
| `seat_session_mismatch` | Thời lượng mismatch ≥ 180 giây | 4 | 0 | 0 | 1,0000 | 1,0000 | 1,0000 |
| `refund_repeat` | ≥ 3 lần hoàn tiền / 86.400 giây theo actor | 4 | 1 | 0 | 0,8000 | 1,0000 | 0,8889 |
| **Tổng theo quy ước evaluator** | **23 scenario bất thường, 24 candidate** | **23** | **1** | **0** | **0,9583** | **1,0000** | **0,9787** |

Quy ước đánh giá cần nói rõ: TP/FN đếm theo scenario của từng luật; FP đếm candidate không khớp scenario đúng loại; candidate phát hiện lặp được theo dõi riêng. Đây là quy ước riêng của [`evaluate.py`](../services/data-analytics/cyberguard_analytics/evaluate.py), không phải confusion matrix phân loại từng event. Dataset hiện tại không có duplicate detection nên cách diễn giải đơn giản hơn; không được tự mở rộng kết luận sang dữ liệu vận hành thật.

False positive của luật hoàn tiền là ví dụ nên dùng khi bảo vệ: chạm ngưỡng cần điều tra, không đủ cơ sở kết luận có gian lận. Các ngưỡng dùng chung với JS giúp hai module áp dụng cùng chính sách.

### 6.3. Isolation Forest: có làm nhưng phải trình bày đúng

Artifact mới xác nhận 100 cây, `contamination=0.06`, `random_state=42`, với 13 đặc trưng thời gian/loại event/severity/thời lượng/số tiền. Kết quả theo **event**, đánh giá trên chính tập đã fit (`in_sample`):

| Thực tế / Dự đoán | Bình thường | Bất thường |
|---|---:|---:|
| Bình thường | 921 | 19 |
| Bất thường | 19 | 41 |

Precision = Recall = F1 ≈ **0,6833**. Đây chưa phải kết quả đánh giá tổng quát trên tập test độc lập. Cũng không nên lấy trực tiếp F1 0,6833 theo event so với F1 0,9787 theo scenario để tuyên bố mô hình nào “thắng” trên cùng phép đo. Muốn so sánh công bằng cần thống nhất đơn vị đánh giá, cách ghép dự đoán với nhãn và tập dữ liệu kiểm thử.

### 6.4. Phần còn cần hoàn thiện và demo

- **CI chưa bao phủ môn này đầy đủ:** [workflow hiện tại](../.github/workflows/ci.yml) có Vision và Node nhưng chưa cài/chạy bộ Analytics. Nên thêm dependency Analytics và pytest riêng; 30 test đạt tại máy hiện tại chưa có nghĩa CI đang bảo vệ môn này.
- **Tái lập môi trường:** thư viện Python dùng nhiều ràng buộc phiên bản mở; nên lưu phiên bản môi trường đã chạy khi đóng gói bài nộp. Lần chạy mới có cảnh báo API pandas sẽ bị bỏ ở phiên bản sau.
- **Phạm vi dữ liệu:** vẫn là 1.000 event mô phỏng; kết quả cao là bằng chứng trên các scenario đã thiết kế, chưa chứng minh phát hiện gian lận ngoài thực tế.
- **Phân biệt hai dashboard:** `/analytics` là dữ liệu database; `/analytics/experiments` là artifact thực nghiệm. Tải lại artifact trên web không tự huấn luyện lại Python và không đổi ngưỡng vận hành.

Demo nên đi từ dataset và quality report → EDA → một luật/case gần ngưỡng → P/R/F1 và false positive → cảnh báo/evidence. Nếu muốn thêm log demo vào database, xem hướng dẫn `npm run demo:analytics -- --dry-run` trong [README môn](subjects/03-data-analytics/README.md) trước khi nhập.

README còn tham chiếu bộ nộp riêng `docs/BAO_CAO_PT_TQHDL/`: báo cáo chính, bản giải thích ngắn, slide và PDF. Các tệp này hiện diện khi bắt đầu khảo sát, nhưng thư mục không còn ở vị trí đó khi kiểm tra liên kết cuối lượt. Cần xác nhận lại nơi lưu và sửa link trước khi đóng gói; chưa thể kết luận bộ nộp đó hiện sẵn sàng. Lần này không duyệt lại toàn bộ trình bày từng trang của các tệp Word/PDF.

**Kết luận môn Analytics:** phần đầy đủ và có bằng chứng khá tốt cho phạm vi học thuật sử dụng synthetic data. Cần giữ đúng cách diễn giải metric và bổ sung CI trước khi coi quy trình kiểm chứng đã hoàn chỉnh.

## 7. Môn 4 — Ngôn ngữ kịch bản JavaScript

### 7.1. Vai trò và kỹ thuật chính

Các script Node.js ESM chạy độc lập để thu thập, xử lý, đồng bộ và bảo trì dữ liệu. Đóng góp của môn là kỹ thuật JavaScript cho tự động hóa có kiểm soát lỗi: streams/async iterators, HTTP bất đồng bộ, timeout, retry, checkpoint, thao tác file, process con và scheduler.

### 7.2. Danh sách lệnh thực tế

Danh sách dưới đây được đối chiếu [`cli.js`](../scripts/src/cli.js), [`commands.js`](../scripts/src/lib/commands.js) và output `--help`. **CLI hiện có 11 lệnh**, không phải 12 lệnh như bảng trong báo cáo cũ.

| Lệnh đúng | Công dụng |
|---|---|
| `logs:collect` | Thu thập log phân trang từ API; lưu checkpoint và chống ghi trùng |
| `logs:process` | Chuẩn hóa JSONL/CSV, xử lý timestamp, duplicate và dòng không hợp lệ |
| `seats:sync` | Gửi quan sát ghế theo batch, lưu tiến độ và xử lý kết quả API |
| `rules:detect` | Chạy luật; dùng `--post` nếu muốn gửi candidate lên API |
| `report:daily` | Xuất báo cáo ngày theo múi giờ Việt Nam |
| `health:check` | Kiểm tra các mục tiêu dịch vụ đã cấu hình |
| `db:backup` | Gọi công cụ dump, tạo checksum và áp dụng retention |
| `alerts:send` | Xử lý cảnh báo qua console/outbox hoặc webhook đã cấu hình |
| `jobs:retry` | Thử lại tác vụ theo giới hạn và trạng thái |
| `scheduler:start` | Chạy lịch tác vụ, kiểm soát chồng lặp và dừng tiến trình |
| `jobs:history` | Đọc lịch sử tác vụ |

Không có lệnh riêng `rules:post` hoặc `config:validate`. Tên `seat:sync`, `daily:report`, `backup`, `alerts:dispatch`, `retries:flush`, `scheduler` trong báo cáo cũ cũng không khớp entrypoint hiện tại.

### 7.3. Bằng chứng kỹ thuật và kiểm thử

| Kỹ thuật | Bằng chứng implementation/test |
|---|---|
| Xử lý log theo luồng | JSONL/CSV, async iteration; subprocess xử lý 100.000 event với `--max-old-space-size=64` |
| HTTP chịu lỗi | Timeout, retry hữu hạn, backoff; kiểm thử phản hồi tạm lỗi và khôi phục |
| Checkpoint/idempotency | Tiếp tục sau lỗi, replay không tạo dữ liệu logic trùng, key ổn định khi post |
| File và đường dẫn | File tạm, sync, rename; kiểm soát thư mục output và symlink/path traversal |
| Khóa và lịch | File lock, PID, thu hồi lock cũ, tránh job chạy chồng, quản lý kết thúc |
| Bảo vệ bí mật | Redaction token/mật khẩu/URI có thông tin xác thực; test log và metadata |
| Backup | Gọi process với argv, không ghép shell; test checksum/retention và lỗi dump |
| Lịch sử | Lưu cục bộ và tích hợp API; trạng thái terminal không bị chuyển ngược |

Lần chạy mới: **56/56 test đạt**, xem [`scripts-tests.txt`](00-overview/reports/2026-12-04-four-subjects/scripts-tests.txt). Mô tả chi tiết từng nhóm kỹ thuật có trong [`design.md`](subjects/04-scripting-language/design.md) và [`test-report.md`](subjects/04-scripting-language/test-report.md).

### 7.4. Nội dung cần sửa hoặc bổ sung

1. **Báo cáo lệnh:** thay danh sách lệnh cũ bằng 11 lệnh đúng ở trên; trình bày `rules:detect --post` thay cho lệnh không tồn tại.
2. **Bộ nhớ:** 64 MiB là giới hạn heap V8 trong subprocess test, không phải bằng chứng tổng RAM/RSS luôn dưới 64 MiB. Dedup vẫn giữ ID và rule detection vẫn có phần dữ liệu trong bộ nhớ; không khẳng định xử lý không giới hạn kích thước.
3. **Trạng thái tác vụ:** code dùng `RUNNING`, `SUCCEEDED`, `FAILED`, `SKIPPED`; sửa từ `COMPLETED` trong báo cáo khi mô tả enum thực tế.
4. **Lint:** [`add-designed-posters.cjs`](../scripts/add-designed-posters.cjs) và [`sync-menu-images.cjs`](../scripts/sync-menu-images.cjs) có tổng 12 lỗi do `require()` không phù hợp rule ESLint hiện tại. Đây là script phụ trợ đang được Git theo dõi; dù core CLI đạt test, bước lint của repository vẫn cần xử lý.
5. **Backup và thông báo thật:** test dùng dump producer/webhook giả lập. Chưa có bằng chứng mới về dump/restore database thật hoặc giao nhận webhook ngoài. Muốn tuyên bố khôi phục được dữ liệu thì cần thử phục hồi vào database tách biệt và kiểm tra kết quả.

Demo nên dùng một input cố định để thu thập/chuẩn hóa, chạy lại kiểm tra không trùng, đồng bộ ghế ở dry-run, sinh báo cáo, xem lịch sử và mô phỏng lỗi mạng. Khi trình bày kết quả phải phân biệt dry-run, outbox mô phỏng và delivery thật.

**Kết luận môn JavaScript:** có đủ chất liệu và kiểm thử cho bài nộp học thuật tốt. Việc cần ưu tiên là sửa báo cáo khớp sản phẩm, làm sạch lint và tránh khẳng định vượt quá phép đo.

## 8. Vì sao chưa thể dựa vào báo cáo cũ để nói “đã xong hết”?

| Nội dung đang có trong tài liệu cũ | Kết quả đối chiếu lần này | Cách xử lý |
|---|---|---|
| Phase 6 ghi hoàn thành toàn diện | Task 3.8 vẫn mở; API tổng và demo liên môn hiện có lỗi | Cập nhật kết luận theo bằng chứng mới sau khi khắc phục |
| Web unit 54, API E2E 200, script 48 trong tổng kết cũ | Hiện tại Web unit 159, API E2E 311 đạt/1 lỗi, scripts 56 đạt | Ghi ngày, phạm vi và kết quả từng lần chạy; không thay lịch sử cũ thành kết quả mới |
| README Vision ghi 53 passed | Lần mới 69 passed, 1 skipped | Đồng bộ số hiện tại và giải thích test bỏ qua |
| Vision throughput giả suy ra chạy hơn 20 camera | Chưa có benchmark YOLO/đa camera | Bỏ suy luận hoặc thực nghiệm bổ sung |
| Cookie `__Host-`, scope nội bộ khác implementation | Code đang dùng `cg_sid`/`cg_csrf`, `seat:observe`, `anomaly:write` | Sửa mô tả bảo mật theo code hoặc thay code có kiểm thử |
| Script 12 lệnh và enum `COMPLETED` | CLI 11 lệnh; enum `SUCCEEDED` | Đồng bộ báo cáo và nội dung demo |
| Audit cũ: 10 moderate, 8 high | Audit mới: 9 moderate, 9 high | Lưu snapshot theo ngày; không coi số cũ là hiện tại |

Bốn bản Word cũ trong `docs/word/<môn>/` đều hiện diện; kiểm tra cấu trúc `.docx` cho thấy **không có ảnh nhúng trong `word/media/` ở cả bốn tệp đó**. Điều này không phủ định phần văn bản/bảng, nhưng sự hiện diện của tệp Word chưa đủ chứng minh đã có đầy đủ ảnh demo theo checklist. Bộ nộp Analytics được README tham chiếu ở `BAO_CAO_PT_TQHDL/` là bộ khác; vị trí hiện tại của bộ này cần kiểm tra lại như mục 6.4.

## 9. Thứ tự hoàn thiện đề xuất

| Ưu tiên | Việc cụ thể | Điều kiện coi là xong |
|---|---|---|
| 1 | Sửa test API phụ thuộc dữ liệu và locator Playwright | Chạy lại toàn bộ API E2E đạt; demo liên môn chạy hết các bước trên schema test |
| 1 | Sửa các khẳng định sai về Vision/CLI/cookie trong bản báo cáo định nộp | Nội dung, số đo, tên lệnh, enum và scope khớp implementation; synthetic được ghi rõ |
| 1 | Hoàn thiện thực nghiệm Vision nếu môn yêu cầu mô hình thật | Có video/nhãn/split, model/config, dự đoán, confusion/P/R/F1/UNKNOWN và FPS/latency thật |
| 2 | Xử lý 12 lỗi lint của script phụ trợ | Lint repository đạt trong phạm vi bài nộp, không chỉ build/test |
| 2 | Đánh giá và xử lý dependency bị audit cảnh báo | Có bản audit mới và quyết định xử lý/giải thích từng nhánh còn tồn đọng |
| 2 | Đưa Analytics vào CI, ghi lại môi trường Python | CI thực sự chạy cả hai service Python bằng các bước tách biệt |
| 3 | Bổ sung ảnh/terminal evidence và đồng bộ bộ báo cáo | Từng môn có bằng chứng riêng, link mở được, số liệu ghi rõ ngày và nguồn |
| 3 | Thử restore backup và delivery thông báo nếu có tuyên bố tương ứng | Có log phục hồi/đối chiếu và kết quả gửi nhận trong môi trường thử nghiệm riêng |

Kịch bản Playwright liên môn hiện còn **tự gửi quan sát và candidate bất thường bằng HTTP**. Ngay cả khi sửa locator và chạy đạt, kịch bản này vẫn chủ yếu chứng minh tích hợp Web/API với input mô phỏng; không thay thế việc chạy YOLO, Python Analytics hoặc JavaScript CLI thật. Khi hoàn thiện bằng chứng, nên có thêm transcript chạy từng producer rồi đối chiếu kết quả trên Web.

## 10. Lệnh tái kiểm tra và nguồn bằng chứng

Chạy từ thư mục gốc sau khi chuẩn bị môi trường theo [README dự án](../README.md). API E2E cần `TEST_DATABASE_URL` trỏ đúng `cyberguard_test`; không trỏ test vào database phát triển/sản xuất.

```bash
# JavaScript / TypeScript
npm -w apps/api test
npm -w apps/web test
node --test scripts/test
npm -w apps/api run test:e2e
npm -w apps/web run test:e2e -- e2e/demo-cross-subject.spec.ts
npx eslint apps packages scripts infra
npm run build
npm audit --omit=dev

# Trong virtualenv có dependency của hai service, chạy pytest từng service riêng
PYTHONPATH=services/image-processing python -m pytest services/image-processing -q
PYTHONPATH=services/data-analytics python -m pytest services/data-analytics -q

# Tính lại thực nghiệm offline ra tệp tạm, không đổi artifact hiện có
PYTHONPATH=services/data-analytics python -m cyberguard_analytics.web_demo \
  --output /tmp/cyberguard-experiment-check.json

# Xác nhận tên lệnh CLI
node scripts/src/cli.js --help
```

Các tệp kết quả của lần kiểm tra này:

- [API/Web unit](00-overview/reports/2026-12-04-four-subjects/api-web-unit-tests.txt), [API E2E tổng](00-overview/reports/2026-12-04-four-subjects/api-e2e.txt), [IDOR chạy riêng](00-overview/reports/2026-12-04-four-subjects/api-idor-isolated.txt).
- [Demo liên môn](00-overview/reports/2026-12-04-four-subjects/web-cross-subject.txt), [JavaScript](00-overview/reports/2026-12-04-four-subjects/scripts-tests.txt), [Vision](00-overview/reports/2026-12-04-four-subjects/vision-tests.txt), [Analytics](00-overview/reports/2026-12-04-four-subjects/analytics-tests.txt).
- [Build](00-overview/reports/2026-12-04-four-subjects/build.txt), [ESLint](00-overview/reports/2026-12-04-four-subjects/eslint.txt), [audit](00-overview/reports/2026-12-04-four-subjects/npm-audit.json), [metric Analytics](00-overview/reports/2026-12-04-four-subjects/analytics-metrics.json).

**Quyết định hiện tại:** tiếp tục dùng dự án làm đồ án liên môn; ưu tiên chốt lại bằng chứng và thực nghiệm Vision. Chưa đánh dấu cả 4 môn hoàn tất chỉ dựa vào tài liệu tổng kết trước đây.
