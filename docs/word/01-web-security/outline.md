# Dàn ý báo cáo — Phát triển phần mềm Web an toàn

**Tên đề tài:** Phát triển hệ thống quản lý Cyber Game an toàn và bảo mật trên nền tảng Web

- **Mở đầu:** lý do chọn đề tài, mục tiêu, phạm vi (MVP, những gì không làm: PC Agent, thanh toán thật)
- **Chương 1 — Khảo sát & phân tích yêu cầu:** nghiệp vụ Cyber Game; actor; yêu cầu chức năng (UC nhóm A, B, C) và phi chức năng (NFR-01, 02, 07, 08); ma trận phân quyền
- **Chương 2 — Thiết kế hệ thống:** kiến trúc (React – NestJS – PostgreSQL); use case diagram; ERD (unique/index/CHECK, partial index một phiên/máy); state machine phiên/thanh toán; sequence mở phiên, kết thúc phiên, nạp tiền; thiết kế API (OpenAPI, mã lỗi)
- **Chương 3 — Phát triển an toàn (secure development):**
  - 3.1 Xác thực: Argon2id, cookie session HttpOnly/SameSite, hết hạn & thu hồi phiên
  - 3.2 Phân quyền: RBAC + object-level authorization, 401 vs 403 vs 404
  - 3.3 Chống tấn công: CSRF double-submit, XSS (React escaping + CSP), SQL injection (ORM tham số hóa), rate limit + khóa tạm
  - 3.4 Toàn vẹn tài chính: VND số nguyên, transaction, idempotency key, `SELECT … FOR UPDATE`, ledger append-only
  - 3.5 Audit & log an toàn: event có request_id, lọc bí mật
  - 3.6 Bảo mật service-to-service: service token + scope
- **Chương 4 — Threat model:** bảng STRIDE → mitigation → test chứng minh
- **Chương 5 — Cài đặt & giao diện:** ảnh các màn hình chính, hướng dẫn chạy
- **Chương 6 — Kiểm thử:** functional (TC-01→07, 13, 14), bảo mật (SEC-01→10), concurrency, dependency audit; bảng kết quả thật
- **Kết luận:** kết quả, hạn chế, hướng phát triển (2FA, PC Agent, thanh toán online)
- **Phụ lục:** tài liệu tham khảo (OWASP Top 10, ASVS), link mã nguồn

Ảnh cần chuẩn bị (`images/`): `architecture.png`, `erd.png`, `usecase-web.png`, `seq-session-start.png`, `seq-session-end.png`, `ui-login.png`, `ui-floor.png`, `ui-sessions.png`, `test-403.png`, `test-concurrency.png`
