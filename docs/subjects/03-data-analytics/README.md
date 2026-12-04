# Học phần 3 — Phân tích và trực quan hóa dữ liệu

**Bộ tài liệu để nộp và thuyết trình:** [Báo cáo chính](../../BAO_CAO_PT_TQHDL/01_Bao_cao_Hoang_Anh_Toan.docx), [lời nhắc để nhìn và nói — 2 trang](../../BAO_CAO_PT_TQHDL/02_Giai_thich_ngan_gon_2_trang.docx), [slide](../../BAO_CAO_PT_TQHDL/03_Slide_thuyet_trinh.pptx). Bản PDF và bản lưu nằm trong cùng thư mục `docs/BAO_CAO_PT_TQHDL/`.

**Đề tài:** Phân tích và trực quan hóa dữ liệu Log phần mềm quản lý Cyber Game nhằm phát hiện hành vi gian lận và sự cố bảo mật.
**Trọng tâm:** dataset log, ETL, kiểm tra chất lượng, EDA, rule-based detection, dashboard, đánh giá Precision/Recall/F1. ML chỉ là mở rộng (P2).
**Sản phẩm bảo vệ:** notebook/báo cáo + dashboard + case study.

## Mã nguồn thuộc môn
- `services/data-analytics/cyberguard_analytics/` (synthetic, ingest, quality, features, rules, evaluate, publish, cli)
- `services/data-analytics/notebooks/` (01_eda, 02_rules_evaluation), `tests/`
- `datasets/synthetic/` (events.jsonl + labels.csv, sinh có seed)
- Dashboard: `apps/web/src/pages/{analytics,security}/`, API `/analytics/overview`, `/security-alerts`

## Use case phụ trách
- **P0:** UC-E01→E08 · **P1:** UC-E09→E12 · **P2:** UC-E13 (Isolation Forest)

## Biểu đồ thực nghiệm trên web

Trang `/analytics` đọc database qua `/api/v1/analytics/overview`: biểu đồ giờ, ngày, loại sự kiện, mức độ, nguồn, bản đồ nhiệt ngày/giờ và histogram đăng nhập. Các tổng số dùng cùng bộ lọc. Để thêm 1.000 log test `SIMULATED` vào database **cục bộ**, dùng `npm run demo:analytics` (xem trước bằng `npm run demo:analytics -- --dry-run`). Lệnh chỉ thêm log, không reset database hoặc thay đổi phiên/ví; mốc thời gian được dịch vào 7 ngày gần nhất và cùng batch trong ngày không bị nhập trùng. Trong giao diện, chọn nguồn `SIMULATED` để xem riêng dữ liệu mô phỏng.

- Mở **Analytics → Biểu đồ thực nghiệm** hoặc `/analytics/experiments` với quyền `analytics.read`.
- Có biểu đồ theo ngày (đường/cột), loại event, severity, bản đồ nhiệt ngày/giờ, P/R/F1 từng luật và ma trận Isolation Forest. Các biểu đồ có chế độ xem bảng.
- Tập đầu vào là dữ liệu `SIMULATED`, độc lập với log trong database. Bộ lọc chỉ áp dụng cho EDA; bảng đánh giá Python luôn dùng toàn bộ tập mẫu và có thời điểm cập nhật.
- Phần **Thử ngưỡng phát hiện đăng nhập sai** thực thi cửa sổ trượt ngay trong trình duyệt, giữ đúng khóa nhóm, biên thời gian và cooldown. Bấm **Chạy thử luật** để áp dụng ngưỡng; **Ngưỡng gốc** khôi phục cấu hình từ `rules.json`. Thao tác này không sửa cấu hình vận hành hoặc gửi cảnh báo lên API.
- Kết quả ML tính theo event trên cùng tập fit; kết quả luật tính theo quy ước scenario của `evaluate.py`, chưa so sánh trực tiếp hai bộ số.

Để chạy lại Python và cập nhật dữ liệu/metric cho web, từ gốc repository trong môi trường analytics đã có extra `ml`:

```bash
python -m pip install -e "./services/data-analytics[ml]"
python -m cyberguard_analytics.web_demo
```

Lệnh xuất `apps/web/public/analytics/experiment.json` và chỉ chấp nhận đầu vào `SIMULATED`. File công khai không chứa actor, username, IP hay metadata gốc; khóa nhóm đăng nhập đã được băm. Bấm **Tải lại dữ liệu** trên web sau khi xuất. Nút này tải lại kết quả đã xuất, không tự chạy Python hoặc huấn luyện lại mô hình.

## Phase / task liên quan
| Phase | Task |
|---|---|
| [Phase 0](../../phases/phase-0-analysis/README.md) | 0.3 `usecase-analytics`, `activity-alert-investigation`; 0.4 `rules.json`, event schema |
| [Phase 5](../../phases/phase-5-data-analytics/README.md) | 5.1 → 5.6 (+ 5.7 P2) |
| [Phase 6](../../phases/phase-6-integration-defense/README.md) | 6.1 bước 5–6 demo, 6.3 báo cáo |

## Bằng chứng cần thu (`evidence/`)
- [ ] Schema log chuẩn hóa + quality report (missing, duplicate, timestamp lỗi)
- [ ] Biểu đồ EDA: sự kiện theo giờ/ngày (stacked severity), histogram login fail, top tài khoản/máy (đã ẩn danh)
- [ ] Bảng định nghĩa rule (ngưỡng từ `rules.json`) + Precision/Recall/F1 từng rule, false positives
- [ ] ≥ 5 nhóm bất thường có kịch bản test (gate Phase 5)
- [ ] Ảnh dashboard `/analytics`, `/security`; case study 1 cảnh báo: log → bằng chứng → điều tra → RESOLVED/FALSE_POSITIVE (TC-15)
- [ ] Mục giới hạn dữ liệu synthetic; phân biệt "sự cố bảo mật" và "gian lận vận hành", không cáo buộc cá nhân

## Không trùng với môn khác
Script JS thu thập/chuẩn hóa log là của môn Ngôn ngữ kịch bản — môn này chỉ **nhận dataset** và trình bày phân tích. Rule JS và Python dùng chung ngưỡng, nhưng phần đánh giá metric chỉ trình bày ở môn này.
