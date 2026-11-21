# Task 4.1 — Thư viện nền + CLI dispatcher (UC-F06)

**Phase:** [PHASE 4 — JavaScript Automation (học phần Ngôn ngữ kịch bản)](README.md) · **Trạng thái:** `TODO` · **Phụ thuộc:** 0.4, 1.1

> Trước khi làm: đọc [Global Constraints + hợp đồng dùng chung](../../implementation-plan.md) và spec `CYBERGUARD_MASTER_SPEC.md`. Làm đúng thứ tự Step; mỗi Step xong thì tick `[x]`.

**Files:** `scripts/package.json` (`"type":"module"`, `"bin": {"cyberguard": "src/cli.js"}`), `src/cli.js`, `src/lib/{args,logger,http,jsonl,atomic-write,checkpoint,lock,rules}.js`; Test `test/lib/*.test.js`, `test/cli.test.js`

**Interfaces — Produces:**
- `parseCommandArgs(argv: string[], spec: { [flag]: { type: 'string'|'boolean', required?, default? } }) -> object` (dựa `node:util.parseArgs`, lỗi → `UsageError`).
- `createLogger({ json: boolean }) -> { info, warn, error }` — ghi stderr, áp `redact` (cùng regex Task 1.4).
- `fetchWithRetry(url, init, { retries = 3, baseDelayMs = 500, timeoutMs = 10000 }) -> Promise<Response>` — retry 429/5xx/lỗi mạng, tôn trọng `Retry-After`, không retry 4xx khác; `AbortSignal.timeout`.
- `readJsonl(path) -> AsyncIterable<{ line: number, value?: object, error?: string }>` (readline stream); `readCsv(path)` tương tự (parser tự viết hỗ trợ quote); `writeJsonlAtomic(path, iterable)` / `writeFileAtomic(path, data)` (ghi `*.tmp` → `fsync` → `rename`); chỉ cho ghi trong `CG_OUTPUT_ROOT` (mặc định `./tmp`, `./datasets`) — path ngoài → lỗi.
- `Checkpoint(path)`: `load() -> object`, `save(obj)` (atomic).
- `acquireLock(name, { staleMs = 3600000 }) -> release()` — file `tmp/locks/<name>.lock` chứa `{pid, startedAt}`, `wx` flag; lock của pid chết hoặc quá `staleMs` → chiếm lại.
- `loadRules() -> rules.json` từ `packages/shared-contracts`.
- `cli.js`: `node scripts/src/cli.js <command> [flags]`; commands: `logs:collect`, `logs:process`, `seats:sync`, `rules:detect`, `report:daily`, `health:check`, `db:backup`, `alerts:send`, `jobs:retry`, `scheduler:start`, `jobs:history`; `--help` toàn cục và từng lệnh. Exit code: `0` OK, `1` lỗi chạy, `2` sai tham số, `3` không lấy được lock.

- [ ] **Step 1: Failing tests** — `cli.js --help` exit 0 liệt kê mọi command; command lạ → exit 2; `fetchWithRetry` với server `node:http` trả 503,503,200 → OK sau 3 lần; 400 → không retry; `writeFileAtomic` ra ngoài output root → throw; lock lần 2 → throw `LockedError`; lock pid không tồn tại → chiếm được; logger không in `token=abc`.
- [ ] **Step 2–4:** FAIL → implement → PASS. **Step 5: Commit** `feat(scripts): core lib and CLI dispatcher`

---

## Definition of Done (spec §20) — tick hết mới đổi trạng thái sang `DONE`

- [ ] Map đúng UC + ưu tiên; mã nguồn chạy thật (mock/giả lập có nhãn `SIMULATED`/`DEMO`)
- [ ] Validation + auth/permission (nếu liên quan)
- [ ] Test ≥ 1 happy path + ≥ 1 negative/edge case — đã **chạy thật**, dán output vào `reports/`
- [ ] Migration/seed nếu đổi schema; cập nhật `docs/api/openapi.yaml` nếu đổi API
- [ ] UI (nếu có): loading / empty / error / success
- [ ] Không secret trong code/log
- [ ] Cập nhật `docs/traceability.md` và bảng tiến độ trong `README.md` của phase
