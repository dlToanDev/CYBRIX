# Báo cáo Word (.docx) — 4 học phần

Mỗi môn một thư mục:

```text
word/<môn>/
├── outline.md                          # dàn ý chương mục (khung báo cáo)
├── images/                             # ảnh chụp màn hình, sơ đồ đã export PNG/SVG
└── CyberGuard_<Mon>_BaoCao.docx        # file nộp cuối (tạo ở Phase 6, Task 6.3)
```

| Môn | Dàn ý | File nộp |
|---|---|---|
| Web an toàn | [01-web-security/outline.md](01-web-security/outline.md) | `CyberGuard_WebAnToan_BaoCao.docx` |
| Xử lý ảnh | [02-image-processing/outline.md](02-image-processing/outline.md) | `CyberGuard_XuLyAnh_BaoCao.docx` |
| Phân tích dữ liệu | [03-data-analytics/outline.md](03-data-analytics/outline.md) | [Báo cáo Hoàng Anh Toàn](../BAO_CAO_PT_TQHDL/01_Bao_cao_Hoang_Anh_Toan.docx) |
| Ngôn ngữ kịch bản | [04-scripting-language/outline.md](04-scripting-language/outline.md) | `CyberGuard_NgonNguKichBan_BaoCao.docx` |

## Quy trình
1. Viết nội dung ở `docs/subjects/<môn>/report.md` theo đúng chương trong `outline.md`.
2. Export sơ đồ Mermaid: `npx -y @mermaid-js/mermaid-cli -i ../diagrams/erd.md -o 01-web-security/images/erd.png`.
3. Dựng `.docx` (pandoc hoặc làm tay theo mẫu của khoa): `pandoc ../subjects/01-web-security/report.md -o 01-web-security/CyberGuard_WebAnToan_BaoCao.docx --resource-path=01-web-security/images` (thêm `--reference-doc=mau-khoa.docx` nếu khoa có mẫu).
4. Kiểm tra: mọi con số trong báo cáo có nguồn ở `docs/phases/*/reports/`; dữ liệu mô phỏng ghi rõ "mô phỏng".

## Phần chung các báo cáo (trình bày ngắn, không chép nguyên văn giữa 4 bản)
Giới thiệu CyberGuard, kiến trúc tổng thể 1 hình, vai trò của môn này trong hệ thống. Phần còn lại phải là nội dung chuyên môn riêng của môn.
