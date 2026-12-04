# Tài liệu CyberGuard — Mục lục

**Đánh giá 4 môn ngày 04/12/2026:** [Báo cáo chi tiết hiện trạng, kết quả kiểm thử và việc còn thiếu](BAO_CAO_DANH_GIA_4_MON.md).

**Tài liệu thuyết trình PT & TQH dữ liệu của Hoàng Anh Toàn:** mở [BAO_CAO_PT_TQHDL/](BAO_CAO_PT_TQHDL/). Ba file cần dùng:

1. [Báo cáo chính](BAO_CAO_PT_TQHDL/01_Bao_cao_Hoang_Anh_Toan.docx).
2. [Lời nhắc để nhìn và nói khi chiếu báo cáo — 2 trang](BAO_CAO_PT_TQHDL/02_Giai_thich_ngan_gon_2_trang.docx).
3. [Slide thuyết trình](BAO_CAO_PT_TQHDL/03_Slide_thuyet_trinh.pptx).

Bản PDF ở `BAO_CAO_PT_TQHDL/PDF/`; bản giải thích dài, tài liệu cũ và mẫu gốc ở `BAO_CAO_PT_TQHDL/Luu_tru/`.

| Thư mục / file | Dùng để làm gì |
|---|---|
| [`implementation-plan.md`](implementation-plan.md) | **Kế hoạch tổng**: ràng buộc chung, quyết định công nghệ, hợp đồng dùng chung, lộ trình, truy vết, rủi ro |
| [`phases/`](phases/) | **Kế hoạch chi tiết từng phase** (`plan.md`) + kết quả kiểm thử thật của phase đó (`reports/`) |
| [`subjects/`](subjects/) | **Tài liệu kỹ thuật theo 4 học phần**: phạm vi môn, UC phụ trách, task liên quan, bằng chứng (`evidence/`), bản nháp báo cáo markdown |
| [`word/`](word/) | **Báo cáo Word nộp cho giảng viên**: dàn ý `outline.md`, ảnh chèn `images/`, file `.docx` cuối |
| `00-overview/` | Repo audit, demo runbook, known limitations (tạo ở Phase 0 / 6) |
| `requirements.md`, `assumptions.md`, `architecture.md`, `traceability.md`, `api/`, `diagrams/`, `ui/`, `testing/` | Tài liệu dùng chung cả 4 môn — tạo ở Phase 0 |

## Phases

| Phase | Kế hoạch | Môn chính |
|---|---|---|
| 0 — Phân tích & thiết kế | [phases/phase-0-analysis/README.md](phases/phase-0-analysis/README.md) | Cả 4 |
| 1 — Foundation & Web Security | [phases/phase-1-foundation-security/README.md](phases/phase-1-foundation-security/README.md) | Web an toàn |
| 2 — Cyber Operations MVP | [phases/phase-2-cyber-operations/README.md](phases/phase-2-cyber-operations/README.md) | Web an toàn |
| 3 — Image Processing | [phases/phase-3-image-processing/README.md](phases/phase-3-image-processing/README.md) | Xử lý ảnh |
| 4 — JS Automation | [phases/phase-4-js-automation/README.md](phases/phase-4-js-automation/README.md) | Ngôn ngữ kịch bản |
| 5 — Analytics & Security Dashboard | [phases/phase-5-data-analytics/README.md](phases/phase-5-data-analytics/README.md) | Phân tích dữ liệu |
| Backlog P1 | [phases/backlog-p1/README.md](phases/backlog-p1/README.md) | Web an toàn |
| 6 — Integration & Defense | [phases/phase-6-integration-defense/README.md](phases/phase-6-integration-defense/README.md) | Cả 4 |

## 4 học phần

| Môn | Tài liệu kỹ thuật | Báo cáo Word |
|---|---|---|
| Phát triển phần mềm Web an toàn | [subjects/01-web-security](subjects/01-web-security/README.md) | [word/01-web-security](word/01-web-security/outline.md) |
| Xử lý ảnh | [subjects/02-image-processing](subjects/02-image-processing/README.md) | [word/02-image-processing](word/02-image-processing/outline.md) |
| Phân tích & trực quan hóa dữ liệu | [subjects/03-data-analytics](subjects/03-data-analytics/README.md) | [word/03-data-analytics](word/03-data-analytics/outline.md) |
| Ngôn ngữ kịch bản (JavaScript) | [subjects/04-scripting-language](subjects/04-scripting-language/README.md) | [word/04-scripting-language](word/04-scripting-language/outline.md) |

> Ghi chú: spec §7.2 đặt thư mục môn ở `docs/01-web-security/…`; dự án dời vào `docs/subjects/…` để tách rõ khỏi `phases/` và `word/`. Ghi nhận trong `assumptions.md` (Task 0.2).

**Quy ước:** viết nội dung ở `subjects/<môn>/report.md` (markdown, dễ review/diff) → khi chốt mới dựng `.docx` trong `word/<môn>/`. Số liệu (metric, kết quả test) chỉ lấy từ `phases/*/reports/` — không điền số chưa đo.
