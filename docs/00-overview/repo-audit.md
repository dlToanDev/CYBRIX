# Repository audit (Task 0.1)

**Ngày:** 2026-11-22 · **Người thực hiện:** AI (Claude Code)

## 1. Hiện trạng repo trước khi bắt đầu
- Chỉ có 2 file đặc tả: `CYBERGUARD_MASTER_SPEC.md`, `CYBERGUARD_AI_PROMPT.md` (giữ nguyên ở root, bản sao trong `docs/00-overview/`).
- Không có mã nguồn, không có package/config, **chưa phải git repo** → đã `git init` (nhánh `main` chứa spec + plan, làm việc trên nhánh `feat/phase-0-2`).
- Tài liệu kế hoạch: `docs/implementation-plan.md`, `docs/phases/*`, `docs/subjects/*`, `docs/word/*`.

## 2. Công cụ trên máy dev (kết quả lệnh thật)
| Công cụ | Lệnh | Kết quả |
|---|---|---|
| Node.js | `node --version` | v22.23.3 |
| npm | `npm --version` | 10.9.9 |
| Docker | `docker --version` | Docker version 29.1.3, build 29.1.3-0ubuntu3~24.04.2 |
| Docker Compose | `docker compose version` | 5.5.0 |
| Python | `python3 --version` | Python 3.12.3 |
| git | `git --version` | git version 2.43.0 |
| psql client | `psql --version` | psql (PostgreSQL) 16.15 (Ubuntu 16.15-0ubuntu0.24.04.1) |
| CPU / RAM | `nproc`, `free -g` | 8 core / 15 GB |

## 3. Điểm cần lưu ý
- Cổng 5432 và 5433 trên máy đã bị container khác chiếm → Postgres của CyberGuard publish ở **55432**.
- Không thấy GPU được cấu hình → YOLOv8n chạy CPU (Phase 3).
- Chưa có video demo có đồng ý → Phase 3 dùng chế độ `SIMULATED` cho tới khi quay xong.

## 4. Rủi ro & phụ thuộc còn thiếu
| Mục | Ảnh hưởng | Xử lý |
|---|---|---|
| Video camera thật | Không đo được metric ảnh | Quay video nhóm tự quay có đồng ý (Phase 3) |
| Model YOLO (`yolov8n.pt`) | Cần tải từ internet | Tải lúc chạy Phase 3, không commit |
| Mẫu báo cáo Word của khoa | Định dạng báo cáo | Chờ người dùng cung cấp |
| Phụ thuộc npm/pip | Chưa cài | Cài trong Task 1.1 / Phase 3, 5 |

## 5. Có thể tái sử dụng
Không có mã nguồn cũ. Tái sử dụng toàn bộ đặc tả, plan và cấu trúc `docs/` đã lập.
