# CyberGuard IoT Lab — ESP32 + cảm biến ghế

Bản demo tương tác cho S-08/S-09, không cần mua phần cứng. Nguồn dữ liệu luôn là `SIMULATED`. IoT bổ sung nguồn quan sát ghế; phần đánh giá YOLO của task 3.8 giữ nguyên phạm vi riêng.

## Xem ngay tại máy

Tại repository root, Node 22 và dependencies đã cài:

```bash
npm run demo:iot
```

Mở **http://127.0.0.1:3210**. Chế độ mặc định chạy offline, không yêu cầu API, database, tài khoản Wokwi hoặc `.env`.

- Kéo khoảng cách hoặc bấm **Có người** / **Trống** cho từng ghế.
- **Nhiễu** cho tín hiệu luân phiên gần/xa để quan sát bộ lọc 3 mẫu liên tiếp.
- **Mất cảm biến** tạo phép đo không hợp lệ → `UNKNOWN`.
- **Ngắt ESP32** ngừng phát quan sát từ toàn bộ thiết bị; bấm lại để kết nối.
- Xem sơ đồ tín hiệu, trạng thái ghế, nhật ký và payload JSON. Màn hình offline không giả vờ API đã nhận dữ liệu.

### Phòng máy 3D

Cảnh 3D có hai bàn máy, ghế, người, cảm biến HC-SR04 và ESP32. Chạy hoàn toàn tại máy bằng Canvas với mô hình và camera phối cảnh 3D; không tải thư viện, mô hình hoặc tài nguyên từ Internet, không yêu cầu WebGL.

- Kéo chuột hoặc một ngón tay trên cảnh để xoay; cuộn hoặc dùng nút **+ / −** để thu phóng.
- Chọn **Phối cảnh / Mặt trước / Từ trên** hoặc **Đặt lại**. Khi canvas được focus, dùng phím mũi tên, `+`, `-`, `Home`.
- Bấm ghế/nhãn trong cảnh hoặc chọn **S-08 / S-09**, sau đó **Điều chỉnh** để đến đúng bảng cảm biến.
- Bấm **Có người**, chờ 3 mẫu: người xuất hiện, ghế chuyển xanh. **Trống** làm người biến mất sau khi lọc. **Mất cảm biến** chuyển ghế sang màu vàng và **Chưa rõ**.
- Tia đo dùng khoảng cách hiện tại; người và màu ghế dùng trạng thái đã lọc. Do đó khi đang chờ xác nhận, tia có thể đổi trước người. Đơn vị cảnh là mét, khoảng cách nhận được là cm.
- **Ngắt ESP32** dừng tia đo; trạng thái cuối giữ đến khi hết ngưỡng mất tín hiệu. Khi adapter không còn truy cập được, cảnh hiển thị **Chưa rõ** và báo mất kết nối; không tiếp tục minh họa tín hiệu đang chạy.
- Chọn **ESP32 / Wokwi** để cảnh dùng các mẫu đọc thực sự từ sketch thay cho cảm biến ảo. Nguồn quan sát vẫn là `SIMULATED`.

Sơ đồ mạch 2D vẫn nằm trong mục **Xem sơ đồ mạch ESP32 và đường đi tín hiệu**. Máy bật giảm chuyển động sẽ không chạy hiệu ứng sóng; cảnh vẫn xoay và cập nhật được.

Quy tắc demo: ≤70 cm là ứng viên `OCCUPIED`, ≥100 cm là ứng viên `EMPTY`; vùng giữa giữ trạng thái trước. Cần 3 mẫu liên tiếp để đổi trạng thái. Sau 5 giây không có mẫu hợp lệ → `UNKNOWN`. Giá trị confidence 1 chỉ biểu thị quyết định quy tắc mô phỏng, không phải độ chính xác cảm biến hoặc YOLO.

## Nối vào CyberGuard thật

Chạy API/Web theo README gốc, migrate/seed local trước, đặt `CAMERA_SECRET_KEY`, `SEED_ADMIN_PASSWORD` và `CG_SEATSYNC_TOKEN` (hoặc `SEED_SEATSYNC_TOKEN`) trong `.env`, rồi:

```bash
npm run demo:iot -- --live
# API khác:
npm run demo:iot -- --live --api=http://localhost:3200 --port=3211
```

Adapter dùng Admin chỉ để tạo/bật camera logic riêng `cam-iot-demo`, đăng ký ROI cho S-08/S-09 rồi đăng xuất. Đây là adapter tương thích contract hiện tại; không tuyên bố có camera/YOLO thật. Quan sát được gửi bằng service token scope `seat:observe` và `source: SIMULATED`. Token CyberGuard không được gửi xuống trình duyệt hoặc đưa vào sketch Wokwi.

Mở `/floor` và `/cameras` trong CyberGuard để xem trạng thái thật đã lưu. API hiện giữ quy tắc mismatch 180 giây nếu máy không có phiên. Adapter không tạo/kết thúc phiên, sửa giá, số dư hay thanh toán. Ngắt ESP32 sẽ ngừng heartbeat; backend chuyển ghế sang UNKNOWN theo `CAMERA_STALE_SECONDS` (mặc định 30 giây) và tick monitor, không tự đóng phiên.

Outbox nằm ở `tmp/iot-demo/outbox.json`, ghi atomically trước HTTP. API lỗi hoặc phản hồi thiếu acknowledgement giữ nguyên ID để gửi lại; backend xử lý duplicate/stale. Giới hạn 500 quan sát chờ gửi; cần kiểm tra lỗi hiển thị nếu đầy. Chạy một adapter live tại một thời điểm để tránh hai tiến trình dùng chung outbox/ghế. Mất tiến trình cần chạy lại `--live` để nạp outbox. Cửa sổ timestamp API tối đa 24 giờ vẫn áp dụng.

## Mở sơ đồ ESP32 trong Wokwi

Hai file có sẵn ở `scripts/iot/wokwi/`, cũng tải được từ mục **Chạy bằng ESP32 trong Wokwi** trên bản xem:

1. Tạo dự án ESP32 trên Wokwi; thay `diagram.json` và `sketch.ino` bằng file của repo.
2. Chạy: hai HC-SR04 có thanh điều chỉnh khoảng cách 2–400 cm; Serial Monitor in payload. Khi `DEMO_KEY` trống, sketch chỉ in Serial, không gọi adapter.
3. Để gửi về adapter local, bật **Private Wokwi IoT Gateway**, đặt `BRIDGE_URL` về `http://host.wokwi.internal:3210/api/reading` và chép khóa ghép nối tạm thời từ bản xem vào `DEMO_KEY`.
4. Chọn nguồn **ESP32 / Wokwi** trên bản xem; bật thiết bị và chạy sketch. Không chép `CG_*_TOKEN` vào Wokwi.

Private Gateway có yêu cầu gói Wokwi trả phí; Public Gateway không truy cập được mạng local. Bản cảm biến ảo tại máy vẫn chạy không cần gói Wokwi này. Sketch dùng thư viện có trong ESP32 Arduino core (`WiFi`, `HTTPClient`), không cần MQTT broker. LED sketch hiển thị phép đo gần tức thời; trạng thái ghế chính thức được lọc ở adapter.

Nguồn chính thức đã đối chiếu:

- [HC-SR04 và cách đổi khoảng cách](https://docs.wokwi.com/parts/wokwi-hc-sr04)
- [ESP32 Wi-Fi, Private Gateway và host.wokwi.internal](https://docs.wokwi.com/guides/esp32-wifi)
- [Định dạng diagram.json](https://docs.wokwi.com/diagram-format)

## Kiểm thử

```bash
node --test scripts/iot/test/demo.test.js
node --test infra/test/iot-preview.test.mjs
npx eslint scripts/iot infra/run-iot-demo.mjs
```

Kiểm tra adapter/rules/HTTP tại máy, khôi phục outbox và schema. File sketch/sơ đồ được kiểm tra cấu trúc và đồng bộ chân; chưa khẳng định firmware đã được biên dịch hoặc chạy trên Wokwi nếu chưa có toolchain/tài khoản tương ứng.
