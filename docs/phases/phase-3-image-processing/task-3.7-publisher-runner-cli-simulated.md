# Task 3.7 — Publisher + runner CLI + SIMULATED (UC-D06)

**Phase:** [PHASE 3 — Image Processing MVP (học phần Xử lý ảnh)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 3.2, 3.5, 3.6

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `cyberguard_vision/publisher.py`, `cyberguard_vision/run.py`, `cyberguard_vision/simulate.py`, `datasets/synthetic/seat-scenario-demo.yaml`; Test `tests/test_publisher.py`, `tests/test_run.py`

**Interfaces — Produces:**
- `make_event(camera_id, change: StateChange, observed_at: datetime, source) -> dict` theo `seat-observation.schema.json`; `event_id = f"{camera_id}-{seat_id}-{int(observed_at.timestamp()*1000)}"` (xác định → chạy lại cùng video không nhân đôi). Video file: `observed_at = --start-at + frame.ts`; RTSP: giờ thực UTC.
- `Publisher(api_url, token_env='CG_VISION_TOKEN', spool_path, max_retries=5)`: `publish(events: list[dict]) -> PublishReport(accepted, duplicate, rejected, spooled)`; retry 5xx/timeout với backoff `0.5·2^n` s + jitter; 4xx không retry; hết retry → append vào spool JSONL; `flush_spool()` gửi lại spool đầu mỗi lần chạy. Không log token.
- Heartbeat: khi không có thay đổi, gửi lại trạng thái hiện tại mỗi `heartbeat_seconds=10` (event_id mới) để API cập nhật `last_seen_at` (tránh stale giả).
- CLI: `python -m cyberguard_vision.run --config configs/cam-a.yaml --video datasets/samples/cam-a.mp4 --start-at 2026-11-22T03:00:00Z [--api http://localhost:3000] [--dry-run --out tmp/seat-events.jsonl] [--no-smoothing] [--display]`; exit code 0/1; in tổng kết processed frames, FPS thực, số change.
- `python -m cyberguard_vision.simulate --scenario datasets/synthetic/seat-scenario-demo.yaml --out tmp/seat-events.jsonl` — sinh event `source: "SIMULATED"` theo kịch bản (S-08 OCCUPIED lúc t+10 s; S-09 OCCUPIED t+20 s không phiên; cam-a im lặng t+300 s).

- [ ] **Step 1: Failing tests** — `make_event` đúng schema (validate bằng `jsonschema` với file trong shared-contracts); cùng input → cùng event_id; server giả (`http.server` trong thread) trả 503 hai lần rồi 202 → accepted sau 3 lần; 422 → không retry, đếm rejected; server tắt → spooled, lần sau flush; `run --dry-run` với video tổng hợp + `FakeDetector` (qua `--detector fake:<file>`) ghi JSONL đúng số change.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(vision): publisher with retry/spool and runner CLI`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
