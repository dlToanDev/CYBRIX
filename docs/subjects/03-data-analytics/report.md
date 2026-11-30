# Báo cáo Phân tích Dữ liệu và An ninh Hệ thống — CyberGuard

**Học phần:** Phân tích Dữ liệu  
**Ngày:** 2026-11-23  
**Trạng thái:** Hoàn thành (Tasks 5.1, 5.2, 5.3, 5.4, 5.7)

---

## 1. Tập Dữ liệu và Đảm bảo Chất lượng (Quality Report)

- **Quy mô dữ liệu:** 1,000 sự kiện tổng hợp (`NormalizedEvent`, nguồn `SIMULATED`) trải dài qua các mốc thời gian vận hành.
- **Tính toàn vẹn & Schema:** 100% bản ghi tuân thủ schema chuẩn `system-event.schema.json`, tất cả `occurred_at` kết thúc bằng `Z`.
- **Kiểm tra chất lượng (`quality.json`):**
  - Số dòng hợp lệ: 1,000 dòng.
  - Số bản ghi trùng lặp: 0 (đã loại trừ qua `event_id` dedup).
  - Định dạng timestamp sai: 0.
  - Loại sự kiện không xác định: 0.

---

## 2. Kết quả Đánh giá các Luật Phát hiện Bất thường (Rule-Based Detection)

Đánh giá trên tập dữ liệu Ground Truth có nhãn bao gồm 5 nhóm bất thường chính và các trường hợp biên gần ngưỡng (near-threshold) để kiểm tra False Positive (FP):

Đơn vị đánh giá là **scenario trong phạm vi từng rule** (`evaluate.py`): mỗi scenario anomaly đóng góp tối đa 1 TP cho rule tương ứng; FN = số scenario anomaly chưa được candidate nào phát hiện; FP = số candidate không chứa sự kiện nào của scenario anomaly đúng loại. Candidate trùng một scenario đã được phát hiện không tăng TP và không bị tính FP — được đếm riêng ở cột *Trùng* để đánh giá độ nhiễu. Candidate chứa sự kiện của nhiều scenario được ghi nhận cho từng scenario đó (mỗi scenario vẫn tối đa 1 TP); việc so khớp dùng tập scenario nên không phụ thuộc thứ tự `source_event_ids`/candidate. Precision = `null` khi rule không phát sinh candidate nào.

Kết quả chạy lại ngày 2026-11-30 (`notebooks/02_rules_evaluation.ipynb` → `results/02_rules_evaluation.html`), 24 candidate:

| Quy luật phát hiện (Rule ID) | Kịch bản bất thường | Scenario | Candidate | TP | FP | FN | Trùng | Precision | Recall | F1-Score |
|---|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| `failed_login_burst` | Brute-force đăng nhập sai (≥ 5 lần/5 phút) | 4 | 4 | 4 | 0 | 0 | 0 | 100% | 100% | 1.00 |
| `access_denied_burst` | Truy cập trái phép liên tiếp (≥ 3 lần/1 phút) | 4 | 4 | 4 | 0 | 0 | 0 | 100% | 100% | 1.00 |
| `off_hours_sensitive_change` | Đổi giá/quyền ngoài giờ hành chính (23:00 - 07:00 VN) | 7 | 7 | 7 | 0 | 0 | 0 | 100% | 100% | 1.00 |
| `seat_session_mismatch` | Ghế có người nhưng không có phiên (≥ 180 giây) | 4 | 4 | 4 | 0 | 0 | 0 | 100% | 100% | 1.00 |
| `refund_repeat` | Hoàn tiền lặp lại (≥ 3 lần/24 giờ) | 4 | 5 | 4 | 1 | 0 | 0 | 80% | 100% | 0.89 |
| **Tổng thể (Overall)** | **Toàn bộ hệ thống** | **23** | **24** | **23** | **1** | **0** | **0** | **95.8%** | **100%** | **0.979** |

> Trên dataset hiện tại không có candidate trùng scenario, nên số liệu theo đơn vị scenario trùng với cách đếm cũ (theo candidate). Với dữ liệu có cảnh báo lặp, cách đếm cũ sẽ thổi phồng TP/recall; cách mới không.

### Phân tích trường hợp False Positive (FP)
- Trường hợp `refund_repeat` ghi nhận 1 FP do một người dùng thực hiện 3 lần hoàn tiền cách quãng gần sát ngưỡng 24 giờ trong kịch bản mô phỏng khách hàng khiếu nại nhiều lần. Đây là hành vi hợp lý cần nhân viên kiểm tra xác minh thực tế, đúng với nguyên tắc cốt lõi: *"Cảnh báo là dấu hiệu cần kiểm tra, không phải kết luận gian lận"*.
- Các trường hợp gần ngưỡng (`near_login_fail_4_in_5m`, `near_login_fail_5_in_7m`, `near_access_denied_2`, `near_seat_occupied` < 180s) đều được bộ lọc cửa sổ trượt và ngưỡng thời gian phân biệt chính xác, không gây báo động giả.

---

## 3. Đánh giá Học máy không giám sát (Isolation Forest — UC-E13)

- Mô hình: `sklearn.ensemble.IsolationForest(contamination=0.06, random_state=42)`.
- Đặc trưng trích xuất: Thời gian trong ngày (giờ, phút), ngày trong tuần, cờ ban đêm (ngoài giờ), các cờ loại sự kiện (`is_auth_fail`, `is_access_denied`, `is_refund`, `is_seat_mismatch`), mức độ nghiêm trọng (`severity_level`), thời lượng và số tiền giao dịch.
- **Kết quả so sánh với Rule Baseline:**
  - Mô hình Isolation Forest phát hiện được các điểm bất thường về thời gian ngoài giờ và tần suất đột biến, tuy nhiên độ chính xác tổng thể thấp hơn phương pháp chuyên gia (Rule-based) do dữ liệu dạng log nghiệp vụ có ranh giới logic rõ ràng theo nghiệp vụ (ngưỡng thời gian, phiên chơi, mã lỗi).
  - **Kết luận:** Hệ thống khuyến nghị tiếp tục sử dụng phương pháp **Rule-first** làm nền tảng phát hiện thời gian thực, kết hợp Isolation Forest làm tín hiệu tham khảo để phát hiện các phân phối lạ chưa được định nghĩa trong luật.

---

## 4. Tài nguyên Bàn giao

1. Dataset: [events.jsonl](file:///home/sotatek/toan/code/CYBRIX/datasets/synthetic/events.jsonl), [labels.csv](file:///home/sotatek/toan/code/CYBRIX/datasets/synthetic/labels.csv)
2. Báo cáo chất lượng: [quality.json](file:///home/sotatek/toan/code/CYBRIX/docs/subjects/03-data-analytics/results/quality.json)
3. Notebooks xuất bản:
   - [01_eda.html](file:///home/sotatek/toan/code/CYBRIX/docs/subjects/03-data-analytics/results/01_eda.html)
   - [02_rules_evaluation.html](file:///home/sotatek/toan/code/CYBRIX/docs/subjects/03-data-analytics/results/02_rules_evaluation.html)
   - [03_isolation_forest.html](file:///home/sotatek/toan/code/CYBRIX/docs/subjects/03-data-analytics/results/03_isolation_forest.html)
4. Đồ thị: [eda_hourly.png](file:///home/sotatek/toan/code/CYBRIX/docs/subjects/03-data-analytics/results/eda_hourly.png), [rules_eval.png](file:///home/sotatek/toan/code/CYBRIX/docs/subjects/03-data-analytics/results/rules_eval.png)
