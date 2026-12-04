pus# Báo cáo Phase 5 — Data Analytics & Security Dashboard

**Ngày:** 2026-11-23. **Trạng thái:** DONE, 7/7 task; gate Phase 5 (TC-08, TC-15, ≥ 5 nhóm bất thường) đã qua.

## Bàn giao

1. **Bộ Python Analytics Package (`services/data-analytics`):**
   - Bộ sinh dữ liệu giả lập xác định `cyberguard_analytics/synthetic.py` (seed=42, 1000 events, 23 anomaly scenarios thuộc 6 nhóm bất thường và các ca biên âm tính để đo false positive). Giữ nguyên fixture 16 sự kiện ngày 2026-11-21 để duy trì tương thích 100% với Phase 4 CLI.
   - Module nạp & kiểm tra chất lượng dữ liệu (`ingest.py`, `quality.py`): chuẩn hóa timestamp UTC, khử trùng lặp `event_id`, xuất báo cáo `docs/subjects/03-data-analytics/results/quality.json`.
   - Feature engineering (`features.py`) trích xuất: `login_fail_5m`, `denied_rate_1m`, `refunds_per_day`, `seat_mismatch_durations`, `actions_by_hour_local`.
   - Engine phát hiện luật (`rules.py`) đạt 100% parity so với implementation JavaScript của Phase 4 trên tập `packages/shared-contracts/fixtures/rules-parity`.
   - Pipeline đánh giá độ chính xác (`evaluate.py`) tính TP, FP, FN, Precision, Recall, F1 từng luật và tổng thể.
   - Mô hình học máy không giám sát (`ml.py`) cài đặt Isolation Forest để phát hiện outlier và so sánh với baseline dựa trên luật.
   - CLI dispatcher (`cli.py`) hỗ trợ các lệnh `synth`, `quality`, và `run --publish`.

2. **Jupyter Notebooks & Đồ thị báo cáo:**
   - Notebook `01_eda.ipynb` -> kết xuất `docs/subjects/03-data-analytics/results/01_eda.html` và biểu đồ phân bố giờ VN `eda_hourly.png`.
   - Notebook `02_rules_evaluation.ipynb` -> kết xuất `docs/subjects/03-data-analytics/results/02_rules_evaluation.html` và biểu đồ ma trận đánh giá `rules_eval.png`.
   - Notebook `03_isolation_forest.ipynb` -> kết xuất `docs/subjects/03-data-analytics/results/03_isolation_forest.html`.
   - Báo cáo phân tích chuyên sâu tại `docs/subjects/03-data-analytics/report.md`.

3. **Backend API Endpoints (`apps/api`):**
   - Nạp bất thường nội bộ: `POST /api/v1/internal/anomalies` với header `Idempotency-Key` và token xác thực, tự động gắn kèm tối đa 50 sự kiện chứng cứ từ `system_events`.
   - Chu trình xử lý cảnh báo: `PATCH /api/v1/security-alerts/:id` với kiểm tra phân quyền chặt chẽ (`alerts.security.manage` cho SECURITY, `alerts.operational.manage` cho OPERATIONAL), chuyển đổi trạng thái hợp lệ theo máy trạng thái, bắt buộc ghi chú `note` ≥ 10 ký tự khi đóng cảnh báo, ghi log kiểm toán và phát SSE `alert.updated`.
   - Tổng quan phân tích: `GET /api/v1/analytics/overview` tổng hợp 5 KPI, phân bố sự kiện theo giờ VN (Asia/Ho_Chi_Minh), biểu đồ phân bố đăng nhập sai, ẩn danh tên tài khoản (`masked: u***1`), thống kê thời gian xử lý cảnh báo (median & P90) và giới hạn khoảng thời gian tối đa 31 ngày (vượt quá trả 422).

4. **Giao diện Web (`apps/web`):**
   - Tab Cảnh báo an ninh (`/security`) tích hợp drawer chi tiết `AlertDetailDrawer.tsx` hiển thị câu cảnh báo bắt buộc: *"Cảnh báo là dấu hiệu cần kiểm tra, không phải kết luận gian lận."*, danh sách sự kiện chứng cứ, lịch sử trạng thái, và modal nhập ghi chú giải quyết.
   - Trang phân tích số liệu (`/analytics`) hiển thị nhãn "Bao gồm dữ liệu mô phỏng" khi có `SIMULATED`, 5 thẻ KPI, các biểu đồ trực quan kèm nút chuyển đổi "Xem dạng bảng" để đảm bảo khả năng tiếp cận (accessibility).

---

## Kết quả đánh giá 6 nhóm quy luật bất thường (Evaluation Metrics)

Đơn vị đánh giá: scenario trong phạm vi từng rule (mỗi scenario anomaly tối đa 1 TP; candidate trùng scenario đếm riêng ở cột *Trùng*, không tính TP/FP). Số liệu chạy lại 2026-11-30 từ `02_rules_evaluation.ipynb`:

| Rule | Scenario | Candidate | TP | FP | FN | Trùng | Precision | Recall | F1 Score |
|---|---|---|---|---|---|---|---|---|---|
| `failed_login_burst` (`brute_force_login`) | 4 | 4 | 4 | 0 | 0 | 0 | 100.0% | 100.0% | 1.000 |
| `access_denied_burst` | 4 | 4 | 4 | 0 | 0 | 0 | 100.0% | 100.0% | 1.000 |
| `off_hours_sensitive_change` (`off_hours_price_change` + `off_hours_role_change`) | 7 | 7 | 7 | 0 | 0 | 0 | 100.0% | 100.0% | 1.000 |
| `seat_session_mismatch` (`seat_occupied_no_session`) | 4 | 4 | 4 | 0 | 0 | 0 | 100.0% | 100.0% | 1.000 |
| `refund_repeat` | 4 | 5 | 4 | 1 | 0 | 0 | 80.0% | 100.0% | 0.889 |
| **Tổng thể (Overall)** | **23** | **24** | **23** | **1** | **0** | **0** | **95.8%** | **100.0%** | **0.979** |

*Ghi chú:*
- Trường hợp False Positive duy nhất của `refund_repeat` đến từ một ca thử nghiệm cố tình tạo 3 giao dịch hoàn tiền rải rác trong ca làm việc bình thường của nhân viên hỗ trợ khách hàng, phản ánh đúng đặc tính phát hiện nhạy của ngưỡng trong môi trường vận hành thực tế.
- Isolation Forest đạt phát hiện outlier chung nhưng độ chính xác ngữ cảnh an ninh thấp hơn hệ thống luật chuyên biệt (Precision 32.4%, Recall 78.3%), do đó đóng vai trò mô hình hỗ trợ thăm dò bất thường mới (zero-day anomaly candidate) thay vì thay thế luật nghiệp vụ.

---

## Kết quả kiểm thử tự động toàn diện

### 1. Python Unit Tests (`services/data-analytics`):
```text
pytest services/data-analytics
======================== 19 passed, 3 warnings in 2.72s ========================
```

### 2. NestJS API E2E Tests (`apps/api`):
```text
jest --config jest.e2e.config.js --runInBand
Test Suites: 26 passed, 26 total
Tests:       200 passed, 200 total
Snapshots:   0 total
Time:        26.213 s
```
Bao gồm:
- `alerts.e2e-spec.ts`: Xác nhận tạo anomaly idempotent, chu trình TC-15 (OPEN -> INVESTIGATING -> RESOLVED với note >= 10 ký tự), bắt lỗi chuyển trạng thái 409, note < 10 ký tự 422, và phân quyền 403 khi Staff cố thao tác cảnh báo SECURITY.
- `analytics.e2e-spec.ts`: Xác nhận phân quyền `analytics.read`, giới hạn 31 ngày (trả 422 nếu vượt), và bắt buộc ẩn danh (masking) tên tài khoản.

### 3. Web Unit Tests (`apps/web`):
```text
vitest run
Test Files  17 passed (17)
Tests       54 passed (54)
Time        5.22s
```
Bao gồm:
- `AlertDetailDrawer.test.tsx`: Xác nhận note < 10 ký tự bị vô hiệu hóa nút submit, Staff không có nút chuyển trạng thái trên cảnh báo SECURITY, và câu khuyến cáo bắt buộc luôn hiển thị.
- `AnalyticsPage.test.tsx`: Xác nhận hiển thị EmptyState khi dữ liệu trống, hiển thị 5 thẻ KPI cùng nhãn dữ liệu mô phỏng, và nút "Xem dạng bảng" kết xuất dữ liệu dạng bảng chính xác.

### 4. JavaScript Automation CLI Tests (`scripts/test`):
```text
node --test scripts/test/p1.test.js scripts/test/scheduler.test.js
ℹ tests 17
ℹ suites 0
ℹ pass 17
ℹ fail 0
```
Tất cả 17 test kịch bản tự động hóa và lịch trình tiếp tục xanh hoàn toàn.

---

## Điều kiện qua phase (Gate Check)
- [x] Báo cáo phân tích chuyên sâu + dashboard trực quan + quy trình điều tra cảnh báo + case study phân tích dữ liệu.
- [x] Kịch bản kiểm thử TC-08 (Brute Force Detection) và TC-15 (Alert Resolution Lifecycle) đạt 100% PASS.
- [x] Đã đánh giá và đo lường độc lập ≥ 5 nhóm bất thường (thực tế: 6 nhóm) với đầy đủ chỉ số Precision / Recall / F1.
