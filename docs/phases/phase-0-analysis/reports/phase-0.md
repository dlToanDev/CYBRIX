# Báo cáo Phase 0 — 2026-11-22

| Task | Kiểm tra | Lệnh | Kết quả thật |
|---|---|---|---|
| 0.1 | Repo khởi tạo, không có `.env` | `git status`, `git log` | Đã `git init`, nhánh `main` + `feat/phase-0-2` |
| 0.2 | Đủ 78 UC | `grep -oE 'UC-[A-F][0-9]{2}' docs/requirements.md \| sort -u \| wc -l` | `78` (P0: `44`) |
| 0.3 | 13 file Mermaid render được | `npx @mermaid-js/mermaid-cli@11 -p pp.json -i <file>` (Chromium `--no-sandbox` do AppArmor) | 13/13 OK |
| 0.4 | OpenAPI hợp lệ; JSON contracts parse được | `npx @redocly/cli@1 lint docs/api/openapi.yaml` | `valid` — 0 error, 16 warning (GET không khai 4xx, server localhost) |
| 0.5 | Mọi UC P0 có dòng truy vết | `diff` danh sách P0 trong requirements với traceability | 44/44 |

**Gate Phase 0:** "Ai được sửa số dư?" → chỉ `LedgerService` trong API (`docs/architecture.md` §3, §5). Trạng thái ghế / phiên / máy tách biệt (`docs/diagrams/state-machines.md`).
