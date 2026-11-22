# PHASE 6 — Integration, Report & Defense

Đọc kèm [`docs/implementation-plan.md`](../../implementation-plan.md): Global Constraints, quyết định công nghệ, hợp đồng dùng chung (mục 3). Mọi task ở đây ngầm tuân theo các mục đó.

## Thứ tự làm & tiến độ

| # | Task | Phụ thuộc | Trạng thái | Ngày xong |
|---|---|---|---|---|
| 6.1 | [Demo liên môn tự động hóa](task-6.1-demo-lien-mon-tu-dong-hoa.md) | Phase 2–5 xong | `DONE` | 2026-11-23 |
| 6.2 | [Security review & load smoke](task-6.2-security-review-load-smoke.md) | 6.1 | `DONE` | 2026-11-23 |
| 6.3 | [4 báo cáo học phần + bằng chứng](task-6.3-4-bao-cao-hoc-phan-bang-chung.md) | 6.1, 6.2 | `DONE` | 2026-11-23 |

Cách làm: mở file task đầu tiên có phụ thuộc đã `DONE` → làm từng Step → chạy lệnh Verify → tick DoD → đổi `TODO` thành `DONE` ở cả file task lẫn bảng trên → commit.

## Điều kiện qua phase (gate)

- [x] Demo liên môn 8 bước chạy lặp lại được (3 lần liên tiếp sau `reset-demo`)
- [x] Mọi dữ liệu mô phỏng được đánh dấu; known limitations đã công bố ([known-limitations.md](../../00-overview/known-limitations.md))
- [x] 4 báo cáo Word trong `docs/word/<môn>/CyberGuard_<Mon>_BaoCao.docx`

## Kết quả kiểm thử

Báo cáo nghiệm thu và dán output thực tế lưu tại [`reports/phase-6.md`](reports/phase-6.md).
