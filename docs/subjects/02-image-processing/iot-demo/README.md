# Bản demo IoT quan sát ghế — 2026-11-23

Bổ sung theo yêu cầu người dùng: xem thử ESP32 + hai cảm biến khoảng cách khi chưa có camera/video thật. Chạy trực tiếp tại máy, có sơ đồ và sketch cho Wokwi. Dữ liệu luôn `SIMULATED`; không thay thế phần đánh giá YOLO trên dữ liệu thật của task 3.8.

## Mở bản xem

```bash
npm run demo:iot
# http://127.0.0.1:3210
```

Có thanh khoảng cách cho S-08/S-09, nút Có người/Trống/Nhiễu/Mất cảm biến và Ngắt ESP32, sơ đồ đường đi tín hiệu, lịch sử/payload quan sát. Mặc định offline, không cần API/.env/tài khoản Wokwi. Giao diện tiếng Việt, responsive điện thoại.

![Bản xem IoT](preview.png)

## Kiểm chứng đã thực hiện

| Kiểm tra | Kết quả |
|---|---|
| `node --test scripts/iot/test/demo.test.js` | 8/8 passed: ổn định 3 mẫu, hysteresis/nhiễu, UNKNOWN, gap recovery, validation/replay, HTTP/origin/key, external-device HTTP, outbox và API chậm |
| `node --test scripts/test` | **56 passed, 0 failed**, 53.70 giây; gồm 48 test cũ và 8 test IoT |
| `node --test infra/test/iot-preview.test.mjs` | **1/1 passed**, Chromium: điều khiển ghế, nhiễu, mất cảm biến, ngắt/kết nối, chọn Wokwi và viewport 390px không tràn ngang |
| `npm run lint` | exit 0; 6 cảnh báo `any` có sẵn ở API/Web. Đã bỏ biến catch không dùng có sẵn trong reset-demo, không chạy lệnh reset |
| API build | `npm -w apps/api run build` exit 0 |
| Live adapter/API thật | Khởi động API tạm :3201 và adapter :3211; camera `cam-iot-demo`, **16 accepted, 0 rejected**, S-08 OCCUPIED, nguồn SIMULATED |
| Mất tín hiệu thật | Ngắt ESP32, dừng heartbeat; đọc DB xác nhận `health=STALE`, S-08/S-09 `UNKNOWN`, nguồn SIMULATED |

Live evidence tại thời điểm kiểm tra:

```json
{"mode":"LIVE","source":"SIMULATED","accepted":16,"rejected":0,"seat08":"OCCUPIED"}
```

Sau ngắt:

```json
{"camera":"cam-iot-demo","health":"STALE","seats":[{"code":"S-08","occupancy":"UNKNOWN","source":"SIMULATED"},{"code":"S-09","occupancy":"UNKNOWN","source":"SIMULATED"}]}
```

API/adapter live tạm đã được dừng sau kiểm thử. Bản xem offline :3210 được giữ để người dùng mở. Không reset database hoặc tạo/kết thúc phiên, sửa tiền/giá. Chỉ tạo nguồn DEMO/ROI, audit và quan sát ghế qua các API hiện hữu.

## Chạy live và Wokwi

[README IoT Lab](../../../../scripts/iot/README.md) có flags, env, pinout và hướng dẫn Wokwi. `npm run demo:iot -- --live` dùng token riêng scope `seat:observe`; token không đưa vào browser/sketch. Adapter dùng một camera logic SIMULATED để tương thích contract ghế hiện tại, không tuyên bố có camera thật.

Wokwi Public Gateway không vào được mạng local; kết nối từ ESP32 Wokwi đến adapter cần Private Gateway theo [tài liệu chính thức](https://docs.wokwi.com/guides/esp32-wifi). Bản xem cảm biến ảo tại máy không phụ thuộc gói Wokwi trả phí.

Đã kiểm tra cấu trúc sơ đồ, chân và sự tương thích payload; **chưa biên dịch/chạy firmware trong Wokwi** vì môi trường chưa có Arduino toolchain/tài khoản gateway. Mã và sơ đồ đã chuẩn bị, không công bố việc chạy firmware chưa thực hiện. Ngưỡng demo không đại diện độ chính xác cảm biến ngoài thực tế.
