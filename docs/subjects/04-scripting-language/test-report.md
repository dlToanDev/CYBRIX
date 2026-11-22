# Kết quả kiểm thử — Phase 4 JavaScript

Verified on 2026-11-23 (Asia/Ho_Chi_Minh), Node **v22.23.2**. Final command `node --test scripts/test` completed with exit **0**:

```text
1..48
# tests 48
# suites 0
# pass 48
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 27612.549096
```

The exact output is [reports/node-test.tap](reports/node-test.tap). `npx eslint scripts` exited **0**, with no diagnostics; [execution note](reports/eslint.txt). `npm -w scripts run build` exited **0** (`node --check src/cli.js`). Prettier checks passed for `scripts/package.json`, `scripts/scheduler.config.json` and the shared expected-candidates JSON.

The sandbox initially rejected local mock HTTP listeners with `listen EPERM`. The full suite was then executed using authorized escalation, with real localhost `node:http` servers and Node CLI subprocesses. No tests were skipped. An earlier full run passed 46/46 before the two requested health regressions were added; the final 48-test run includes both fixes.

| Area | Executed evidence |
| --- | --- |
| Core/CLI | Required flags, unknown commands, invalid arguments and missing tokens exit 2; global and per-command help; scoped durable output; traversal/sibling/symlink/dangling-symlink rejection; dead/stale mutex reclaim; bounded retry and timeout. |
| Secret handling | Recursive sensitive keys, serialized JSON strings with escaped quotes, bearer strings, PostgreSQL/RTSP credentials, known environment secrets, nested run metadata and error summaries. |
| Collection / TC-12 | Three pages write 1200 unique events. Replay writes 0 new lines. Five later tail events remain discoverable despite final `nextCursor:null`. Page-2 HTTP 500 preserves page-1 checkpoint. Injected post-fsync/pre-checkpoint crash and torn-tail restart are duplicate-safe. |
| Normalization | Exact output bytes; UTC conversion from `+07:00`; unknown event and unzoned timestamp rejection; invalid-line rejects; duplicate counts; strict exit 1 versus normal exit 0; quoted comma/quote/multiline CSV round trip. |
| Streaming | A real subprocess with `--max-old-space-size=64` processed **100000** events successfully. The test took **22439.003559 ms** in the final run. This is a JavaScript heap limit, not a total RSS limit. |
| Seat sync | Shared schema rejects missing observed time locally; transient 503 retry; four API result statuses; acknowledged-line resume; remote success/checkpoint-loss replay yields duplicate; dry-run sends nothing. |
| Rules | Five failures/four minutes; no trigger across six minutes; ten continuous failures suppressed by cooldown; cooldown expiry; group isolation; access-denied window; Vietnam off-hours boundaries; seat duration and UNKNOWN safety; exact parity across five rule types. |
| Anomaly delivery | `producer:WORKER`, shared-schema validation, stable SHA-256 idempotency headers, `[SIMULATED]` provenance and dry-run no POST/output. |
| Scheduler/history | Overlap SKIPPED; stop waits for active work; timeout and failure FAILED; another job still succeeds; actual failing/succeeding child processes; allowlist; local history during API 503; camelCase API pagination; terminal state protection; health metadata only on terminal FAILED. |
| P1 | Deterministic synthetic Markdown snapshot; Vietnam date boundaries; integer revenue; all-settled health timeout; degraded HTTP 200 is unhealthy; DATABASE_URL/PG override selection; safe dump argv/environment; checksum and selective seven-file retention; paged alerts, SIMULATED outbox and dedup; explicit webhook; retry limit across invocations and early stop on recovery. |
| Dry runs | Collection GET-only, seat sync, normalization, anomaly posting, backup, alerts, retry and scheduler preview avoid writes/real POSTs; automatic history and locks are bypassed. |

## Parent integration evidence

After the scripts suite, the parent ran all six §14.2 commands against its running API **3200**, PostgreSQL **55432** and Vite **5175**. The scripts worker read the actual transcript at [tmp/phase-3-4-cli-demo.log](../../../tmp/phase-3-4-cli-demo.log); all six commands report exit **0**. These are parent-executed integration results, separate from the mock-server suite above.

```text
--help: all 11 commands listed, exit 0
logs:collect --from=2026-11-20 --dry-run:
{"pages":1,"written":16,"skippedDuplicate":0}
logs:process --input=./datasets/synthetic/events.jsonl --output=./tmp/cleaned.csv:
{"processed":16,"skipped":0,"failed":0}
seats:sync --input=./datasets/synthetic/seat-events.jsonl --dry-run:
{"sent":3,"accepted":0,"duplicate":0,"stale":0,"rejected":0}
report:daily --date=2026-11-21 --output=./tmp/daily-report.md:
{"processed":16,"failed":0,"sessions":1,"revenueVnd":"25000","simulated":true,"output":"./tmp/daily-report.md"}
health:check: processed=4, failed=0; api/db/web/vision-spool all ok.
```

The report's 25000 VND is **SIMULATED demo revenue**, not real financial evidence. Seat dry-run counters do not claim API acceptance. Database health reports TCP reachability only; vision-spool health reports directory existence only.

## Limits and integration boundary

Backup tests inject a deterministic dump producer; no real `pg_dump`, restore or recovery drill was performed by this worker. Webhook tests use localhost and the default adapter is a SIMULATED outbox; no real external delivery is claimed. A webhook receiver must honor the idempotency key to suppress replay after a delivery/checkpoint crash. Shared fixture parity is validated by JavaScript; no analytics/Python implementation parity run is claimed.

Rule detection sorts its dataset in memory. Normalization streams records but retains IDs for exact deduplication, so the 100k/64 MiB outcome is a measured bound, not unlimited-memory scalability. Multi-file processing output is individually atomic, not a transactional bundle. Collection follows the API's timestamp/cursor ordering; intentionally backdated data before the cursor needs a fresh date-range collection. Static seat timestamps must be refreshed for real ingestion within the API time window.

API implementation, root workspace/CI, OpenAPI, phase statuses and broader backend/web/Python evidence remain parent-owned. This worker changed only the requested script/fixture/subject-doc paths, authorized dependency lock entries and the requested completion report. No commit or agent spawn was performed.
