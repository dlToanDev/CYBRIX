# Mã lỗi API

Mọi lỗi trả body:
```json
{ "error": { "code": "STATION_BUSY", "message": "Máy đang có phiên chơi", "requestId": "req_01J…", "details": [] } }
```
Không bao giờ trả stack trace, câu SQL, đường dẫn file server hay secret.

| HTTP | Code | Khi nào |
|---|---|---|
| 400 | `BAD_REQUEST` | JSON hỏng |
| 400 | `IDEMPOTENCY_KEY_REQUIRED` | Thiếu `Idempotency-Key` ở route bắt buộc |
| 401 | `UNAUTHENTICATED` | Thiếu/sai/hết hạn session hoặc service token; đăng nhập sai (thông báo chung) |
| 403 | `FORBIDDEN` | Thiếu permission/scope (+ event `ACCESS_DENIED`) |
| 403 | `CSRF_INVALID` | Method ghi thiếu/sai `X-CSRF-Token` |
| 403 | `HTTPS_REQUIRED` | `ENFORCE_HTTPS=true` và request ghi qua HTTP |
| 404 | `NOT_FOUND` | Không tồn tại hoặc không thuộc quyền xem (IDOR) |
| 409 | `STATION_BUSY` | Máy đã có phiên mở / bật bảo trì khi đang có phiên |
| 409 | `STATION_IN_MAINTENANCE` | Mở phiên trên máy bảo trì |
| 409 | `SESSION_NOT_OPEN` | Thao tác trên phiên không còn ACTIVE/PAUSED |
| 409 | `PRICING_OVERLAP` | Khoảng hiệu lực giá chồng nhau |
| 409 | `INVALID_TRANSITION` | Chuyển trạng thái không hợp lệ |
| 409 | `CONFLICT` | Trùng khóa duy nhất (username, code…) / tự khóa chính mình |
| 422 | `VALIDATION_FAILED` | DTO không hợp lệ (`details` = danh sách trường) |
| 422 | `IDEMPOTENCY_KEY_REUSED` | Cùng key nhưng body khác |
| 422 | `PRICING_NOT_FOUND` | Zone không có giá hiệu lực |
| 422 | `SEAT_CAMERA_MISMATCH` | Ghế không thuộc ROI của camera |
| 422 | `WALLET_NOT_AVAILABLE` | Chọn WALLET cho khách vãng lai |
| 429 | `RATE_LIMITED` | Vượt rate limit |
| 500 | `INTERNAL` | Lỗi không lường trước (log server kèm requestId) |
