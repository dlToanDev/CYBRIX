# Sử dụng và demo terminal

From the repository root, install with `npm install` and run `node scripts/src/cli.js --help`. The workspace test command is `npm -w scripts test`; the phase gate command is `node --test scripts/test`. Full flags, environment, counters, cron schedules and exit codes are in [scripts/README.md](../../../scripts/README.md).

The six §14.2 command interfaces are implemented:

```bash
node scripts/src/cli.js --help
node scripts/src/cli.js logs:collect --from=2026-11-20 --dry-run
node scripts/src/cli.js logs:process --input=./datasets/synthetic/events.jsonl --output=./tmp/cleaned.csv
node scripts/src/cli.js seats:sync --input=./datasets/synthetic/seat-events.jsonl --dry-run
node scripts/src/cli.js report:daily --date=2026-11-21 --output=./tmp/daily-report.md
node scripts/src/cli.js health:check
```

For the parent integration API on port 3200, set `CG_API_URL=http://localhost:3200` and supply `CG_WORKER_TOKEN` in the environment. Collection dry-run reads the API and requires that token. Seat-sync dry-run validates locally and needs no token. Real synchronization needs a separate `CG_SEATSYNC_TOKEN`, current timestamps and configured camera/seat codes. Do not publish tokens or `.env` contents in terminal transcripts.

The static event fixture is SIMULATED. In the automated fixture report it yields 16 events, one session started and 25000 VND **demo** revenue. The parity fixture yields five candidates prefixed `[SIMULATED]`. These measured fixture outcomes are separate from the parent's live API smoke transcript. A real-data source is not inferred merely because an API is reachable.

For health, `DATABASE_URL` supplies the host and port unless explicit `PGHOST` or `PGPORT` overrides them; this repository's port 55432 is therefore respected when present in the URL. Set `CG_WEB_URL` to the active web server. Set `CG_VISION_SPOOL` to an existing **directory**, not a JSONL file. Missing services intentionally produce exit 1 while retaining the other probe results and a FAILED terminal history record.

Backups require explicit allowed output roots and PG environment credentials:

```bash
CG_OUTPUT_ROOT=tmp:datasets:backups node scripts/src/cli.js db:backup --output-dir=backups --keep=7 --dry-run
node scripts/src/cli.js scheduler:start --config=scripts/scheduler.config.json --dry-run
node scripts/src/cli.js jobs:history --limit=20 --json
node scripts/src/cli.js jobs:retry --script=collect-logs --max=3 --dry-run
```

All dry runs avoid output/history/lock/checkpoint writes and POST requests. Remove `--dry-run` only when the intended environment and input are configured. Without `ALERT_WEBHOOK_URL`, `alerts:send --channel=webhook` writes a local outbox explicitly labeled SIMULATED. Retrying external notifications after a crash requires destination support for the stable idempotency header.

The parent has now executed all six commands successfully against API 3200, PostgreSQL 55432 and Vite 5175. The actual [integration transcript](../../../tmp/phase-3-4-cli-demo.log) shows all exit 0: collection 16, normalized 16, seat dry-run 3, report 16 events/one session/25000 VND SIMULATED, health four probes up. See the [test report](test-report.md) for the distinction between parent integration and worker mock tests.
