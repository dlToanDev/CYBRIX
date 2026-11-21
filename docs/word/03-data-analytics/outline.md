# Dàn ý báo cáo — Phân tích và trực quan hóa dữ liệu

**Tên đề tài:** Phân tích và trực quan hóa dữ liệu Log phần mềm quản lý Cyber Game nhằm phát hiện hành vi gian lận và sự cố bảo mật

- **Mở đầu:** mục tiêu, câu hỏi phân tích, phạm vi (rule-first; ML là mở rộng)
- **Chương 1 — Cơ sở lý thuyết:** log có cấu trúc; quy trình ETL/EDA; phát hiện bất thường dựa trên luật, cửa sổ trượt; (tùy chọn) Isolation Forest; metric đánh giá
- **Chương 2 — Nguồn dữ liệu & schema:** các loại event (đăng nhập, từ chối truy cập, đổi quyền/giá, phiên, giao dịch, camera, script); schema chuẩn hóa; cách sinh dữ liệu synthetic có nhãn và giới hạn của nó
- **Chương 3 — Tiền xử lý & chất lượng dữ liệu:** dedup, timestamp/timezone, giá trị thiếu; bảng quality report
- **Chương 4 — Phân tích khám phá (EDA):** sự kiện theo thời gian, theo severity, theo khu vực/máy; phân bố login fail; nhận xét
- **Chương 5 — Phát hiện bất thường:** định nghĩa 5–6 rule (ngưỡng, cửa sổ, cooldown); feature tương ứng; kết quả phát hiện
- **Chương 6 — Đánh giá:** confusion matrix & P/R/F1 từng rule; phân tích false positive / false negative; (P2) so sánh ML với rule
- **Chương 7 — Dashboard & quy trình xử lý cảnh báo:** KPI, biểu đồ, bộ lọc; case study một cảnh báo từ log → bằng chứng → điều tra → kết luận
- **Kết luận:** kết quả, giới hạn dữ liệu mô phỏng, cảnh báo ≠ kết luận gian lận, hướng phát triển
- **Phụ lục:** notebook, mô tả trường dữ liệu, `rules.json`

Ảnh cần chuẩn bị (`images/`): `data-flow.png`, `eda-events-by-hour.png`, `eda-severity.png`, `login-fail-hist.png`, `confusion-*.png`, `dashboard-analytics.png`, `dashboard-security.png`, `case-study-*.png`
