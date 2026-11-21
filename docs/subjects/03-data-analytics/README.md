# Học phần 3 — Phân tích và trực quan hóa dữ liệu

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
