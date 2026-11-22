# CyberGuard JavaScript automation

Phase 4 provides eleven real CLI commands in plain ESM JavaScript, with exported library functions and `node:test` tests. Run commands from the repository root using Node 22 or newer. All bundled datasets and parity fixtures are **SIMULATED**. No live-data or production-delivery result is claimed here.

## Install and verify

```bash
npm install
node scripts/src/cli.js --help
node --test scripts/test
npm -w scripts test
npx eslint scripts
```

Local dependencies are pinned to `node-cron@4.2.1`, `ajv@8.17.1` and `ajv-formats@3.0.1`; root `package-lock.json` contains the workspace resolution. Each script also works directly, for example `node scripts/src/process-logs.js --help`. Importing a module does not execute a CLI or call `process.exit()`.

## Environment

| Variable | Behavior |
| --- | --- |
| `CG_API_URL` | API origin, default `http://localhost:3000`; `/api/v1` appended once. `--api` overrides it. |
| `CG_WORKER_TOKEN` | Worker bearer: `events:read`, `automation:write`, `alerts:read`, anomaly write scope configured by the API. Required for collection, including its read-only dry run, alert delivery, and real `rules:detect --post`. |
| `CG_SEATSYNC_TOKEN` | Separate bearer with `seat:observe`; required for real seat synchronization. Camera and seat identifiers are codes, such as `cam-a`, `S-08`. |
| `CG_OUTPUT_ROOT` | Colon-separated explicit allowed output directories. Default roots are `./tmp` and `./datasets`. Overrides replace defaults: include `tmp:datasets:backups` to enable backups and retain normal outputs. Paths resolve existing symlinks and require directory containment. |
| `CG_HISTORY_PATH` / `CG_LOCK_DIR` | Optional local history and mutex locations; default `tmp/job-history.jsonl` and `tmp/locks`. Must be inside an allowed root. |
| `PGDATABASE`, `PGHOST`, `PGPORT`, `PGUSER`, `PGPASSWORD` | Backup database name and libpq credentials/environment. Passwords never enter command arguments. `PGDATABASE` is a name, not a connection URL. |
| `DATABASE_URL` | The DB health TCP probe derives host/port from this URL when `PGHOST`/`PGPORT` are unset; otherwise defaults are `127.0.0.1:5432`. Explicit PG variables override the URL. Backup uses libpq PG variables. |
| `CG_WEB_URL` | Web health URL; default `http://localhost:5173`. |
| `CG_VISION_SPOOL` | A **directory**, default `tmp/vision-spool`. The health probe checks its existence, not producer freshness. |
| `ALERT_WEBHOOK_URL` | Explicit webhook destination only. Without it, `--channel=webhook` writes a clearly labeled **SIMULATED** local outbox. |

Supply tokens through the environment without printing them. Logs, nested metadata, serialized JSON strings, bearer values, known environment secrets and credentials in URI schemes such as PostgreSQL/RTSP are redacted.

## Commands

Every command accepts `--help`, `--dry-run`, `--api=URL`, and `--json`. Results are JSON except human-readable help/history. Diagnostics go to stderr. Dry runs do not create output, locks, history or checkpoints, and never POST to the API or a webhook; collection and alert dry runs still GET their inputs.

| Command | Example from repository root | Output |
| --- | --- | --- |
| `logs:collect` | `node scripts/src/cli.js logs:collect --from=2026-11-20 --dry-run` | GET cursor pages with limit 500; counts. Real run appends `datasets/raw/events-YYYYMMDD.jsonl`, preserving API DTOs. Options: `--to`, `--out-dir`, `--checkpoint`. |
| `logs:process` | `node scripts/src/cli.js logs:process --input=datasets/synthetic/events.jsonl --output=tmp/cleaned.csv` | Atomic cleaned output, `.summary.json`, `.rejects.jsonl`; output extension chooses CSV or JSONL. Input inferred by extension or `--format=csv`. Invalid rows counted; `--strict` changes exit to 1. |
| `seats:sync` | `node scripts/src/cli.js seats:sync --input=datasets/synthetic/seat-events.jsonl --dry-run` | Shared-schema validation, batches 1–100 (`--batch-size=50`), counters for accepted/duplicate/stale/rejected, line checkpoint after successful response. |
| `rules:detect` | `node scripts/src/cli.js rules:detect --input=tmp/cleaned.jsonl --output=tmp/candidates.json --post --dry-run` | Five shared rules; `--rules=path` overrides rule configuration. Real posts add `producer:WORKER`, validate the shared anomaly schema and use a stable SHA-256 idempotency key. |
| `report:daily` | `node scripts/src/cli.js report:daily --date=2026-11-21 --output=tmp/daily-report.md` | Vietnamese Markdown, event/severity counts, sessions started, integer VND revenue and top rule counts from event metadata. `--format=csv` exports CSV; optional `--input`, date defaults to today in Vietnam. |
| `health:check` | `node scripts/src/cli.js health:check --targets=api,db,web,vision-spool` | Parallel bounded probes. API checks JSON `status`/`db`, including degraded HTTP 200. DB probe is TCP connectivity only. Failures exit 1 and terminal run metadata contains `eventType:SERVICE_UNHEALTHY`. |
| `db:backup` | `CG_OUTPUT_ROOT=tmp:datasets:backups node scripts/src/cli.js db:backup --output-dir=backups --keep=7 --dry-run` | Backup plan; real run spawns `pg_dump` with argv/environment, then fsync, publish, SHA-256 sidecar, retention. Only this CLI's own backup filename pattern is rotated. |
| `alerts:send` | `node scripts/src/cli.js alerts:send --since=2026-11-21T00:00:00Z --channel=webhook` | Reads all pages of OPEN alerts; default webhook adapter writes deterministic `tmp/outbox/*.json` with `delivery:SIMULATED`. `--channel=console` prints alerts. Destination-specific checkpoint dedup. |
| `jobs:retry` | `node scripts/src/cli.js jobs:retry --script=collect-logs --max=3 --dry-run` | Plans or retries latest unresolved original failure, with bounded backoff, total per-original attempt limit, and new `<original>-retry-N` run keys. Uses saved command/args or bundled scheduler configuration. |
| `scheduler:start` | `node scripts/src/cli.js scheduler:start --config=scripts/scheduler.config.json --dry-run` | Validates and previews jobs; real mode uses node-cron, timezone `Asia/Ho_Chi_Minh`, job locks, 10-minute default timeout, safe Node subprocesses and graceful SIGINT/SIGTERM waiting. |
| `jobs:history` | `node scripts/src/cli.js jobs:history --limit=20 --json` | Paged camelCase API history merged with local history; local fallback when API unavailable. Optional `--script` and `--status`. |

Exit codes: **0** successful completion; **1** runtime/health failure; **2** invalid arguments or missing required token; **3** lock already held. Processing tolerates rejected input rows unless `--strict` is set. Locks with dead owners or expired leases can be reclaimed.

## Durable processing and automation history

Collection fsyncs each page's daily output before advancing its checkpoint. A crash before checkpoint save replays the page, deduplicating existing event IDs. A torn final JSONL record is truncated and fetched again; a complete final record without a newline is retained. When `nextCursor` is null, the collector saves the input cursor of the final page and revisits it. This avoids losing events arriving after the previous last page. Changing `from`/`to` resets the saved query cursor.

Normalization accepts snake_case or camelCase events, requires timestamp timezones, converts to UTC `Z`, validates shared enums/schema and redacts metadata. CSV parsing handles commas, escaped quotes, CRLF and quoted multiline fields. Output is written to an exclusive temporary file, fsynced and renamed. Exact dedup retains event IDs in memory; the 100,000-event/64 MiB test demonstrates the measured dataset size, not unlimited scaling. Rule detection sorts its input in memory.

Actual commands write local RUNNING and terminal history before API publication. API downtime is recorded as a delivery warning and does not turn a successful job into a failure or mask a failed job. Terminal run keys cannot regress. A scheduler child is managed by its parent, avoiding duplicate history and lock acquisition. Failed children and timeouts produce FAILED history; overlaps produce SKIPPED. Child commands are allowlisted and spawned without a shell.

The default scheduler configuration collects every five minutes; normalizes and detects every ten minutes; checks health every minute; reports at 00:05 Vietnam time. Its processing input is the bundled **SIMULATED** fixture. Adjust input paths for a real collection pipeline. Jobs fail independently; ordering between jobs on the same minute is not a dependency guarantee.

## Observed results and limits

Automated mock-server/fixture results include:

```json
{"pages":3,"written":1200,"skippedDuplicate":0}
{"pages":1,"written":0,"skippedDuplicate":200}
{"processed":1,"skipped":1,"failed":2}
{"processed":100000,"skipped":0,"failed":0}
```

The synthetic report snapshot contains 16 events, one session started, and **25000 VND demo revenue**. Shared parity produces five candidates, each summary prefixed `[SIMULATED]`. These are test results, not claims about real operational activity. See [test report](../docs/subjects/04-scripting-language/test-report.md) and [TAP evidence](../docs/subjects/04-scripting-language/reports/node-test.tap).

The checked-in seat observations have fixed demo timestamps. Real API ingestion rejects observations outside its time window; regenerate timestamps before a real seat-sync demonstration. API replay deduplication is supported through event IDs. Remote webhook delivery is at least once after a crash between successful delivery and checkpoint save; the destination must honor `Idempotency-Key` for duplicate suppression. Local outbox filenames are deterministic. Backup tests use an injected dump process; they do not prove PostgreSQL restore. Parent integration owns the six real §14.2 commands, API/OpenAPI/CI changes, and phase status updates.

## Parent six-command integration evidence

The parent subsequently ran all six §14.2 commands successfully against API 3200, PostgreSQL 55432 and Vite 5175. The scripts worker read [the actual transcript](../tmp/phase-3-4-cli-demo.log): help listed eleven commands; collection dry-run counted 16 events; normalization processed 16 with no skips/rejects; seat dry-run validated 3; report counted 16 events, one session and 25000 VND **SIMULATED** revenue; health returned four successful probes. All six exited 0. This parent-executed smoke run does not claim real seat ingestion or real financial transactions. Full results and limitations are in the [test report](../docs/subjects/04-scripting-language/test-report.md).
