from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
import threading

import jsonschema
import pytest

from cyberguard_vision.publisher import Publisher, make_event
from cyberguard_vision.tracker import StateChange


def event(n=0):
    return make_event("cam-a", StateChange("S-08", "OCCUPIED", .9, n), datetime.fromtimestamp(1700000000+n, timezone.utc), "SIMULATED")


@pytest.fixture
def server():
    class Handler(BaseHTTPRequestHandler):
        calls = []
        statuses = []
        mode = "accepted"
        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
            self.calls.append((self.path, body, self.headers.get("Authorization")))
            status = self.statuses.pop(0) if self.statuses else 202
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            events = body["observations"]
            results = [{"eventId": e["event_id"], "status": self.mode} for e in events]
            if self.mode == "partial":
                results = [{"eventId": events[0]["event_id"], "status": "accepted"}]
            if self.mode == "mixed":
                results = [{"eventId": e["event_id"], "status": status} for e, status in zip(events, ["accepted", "duplicate", "stale", "rejected"])]
            if self.mode == "ambiguous":
                results = [{"eventId": events[0]["event_id"], "status": status} for status in ("accepted", "duplicate")]
            self.wfile.write(json.dumps({"results": results}).encode())
        def log_message(self, *args): pass
    http = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=http.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{http.server_port}", Handler
    http.shutdown()
    http.server_close()
    thread.join()


def publisher(tmp_path, monkeypatch, url, **kwargs):
    monkeypatch.setenv("CG_VISION_TOKEN", "unit-secret")
    return Publisher(url, spool_path=tmp_path / "spool.jsonl", sleep=lambda _: None, jitter=lambda: 0, **kwargs)


def test_event_schema_deterministic_and_timezone():
    schema = json.loads((Path(__file__).resolve().parents[3] / "packages/shared-contracts/schemas/seat-observation.schema.json").read_text())
    jsonschema.Draft202012Validator(schema, format_checker=jsonschema.FormatChecker()).validate(event())
    assert event() == event() and event()["event_id"].endswith("1700000000000")
    with pytest.raises(ValueError):
        make_event("cam-a", StateChange("S-08", "EMPTY", 1, 0), datetime(2026, 1, 1), "SIMULATED")


def test_live_http_503_twice_then_202(tmp_path, monkeypatch, server):
    url, handler = server
    handler.statuses = [503, 503, 202]
    p = publisher(tmp_path, monkeypatch, url)
    report = p.publish([event()])
    assert (report.accepted, report.spooled, report.rejected) == (1, 0, 0)
    assert len(handler.calls) == 3
    assert handler.calls[0][0] == "/api/v1/internal/seat-observations"
    assert handler.calls[0][2] == "Bearer unit-secret"
    assert "unit-secret" not in p.spool_path.read_text()


@pytest.mark.parametrize("status", [400, 401, 403, 422, 429])
def test_4xx_terminal_no_retry(tmp_path, monkeypatch, server, status):
    url, handler = server
    handler.statuses = [status]
    p = publisher(tmp_path, monkeypatch, url)
    report = p.publish([event()])
    assert report.rejected == 1 and report.spooled == 0 and len(handler.calls) == 1


def test_offline_spools_then_flushes(tmp_path, monkeypatch, server):
    url, handler = server
    p = publisher(tmp_path, monkeypatch, url, max_retries=0)
    # A bound but closed local socket gives a deterministic refused connection.
    import socket
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        unused = sock.getsockname()[1]
    offline = publisher(tmp_path, monkeypatch, f"http://127.0.0.1:{unused}", max_retries=0)
    assert offline.publish([event()]).spooled == 1
    assert json.loads(p.spool_path.read_text()) == event()
    assert p.flush_spool().accepted == 1
    assert p.spool_path.read_text() == ""


def test_batch_limit_and_per_event_results(tmp_path, monkeypatch, server):
    url, handler = server
    handler.mode = "duplicate"
    p = publisher(tmp_path, monkeypatch, url)
    report = p.publish([event(i) for i in range(205)])
    assert report.duplicate == 205
    assert [len(body["observations"]) for _, body, _ in handler.calls] == [100, 100, 5]


def test_partial_response_retains_only_unacknowledged(tmp_path, monkeypatch, server):
    url, handler = server
    handler.mode = "partial"
    p = publisher(tmp_path, monkeypatch, url, max_retries=0)
    report = p.publish([event(0), event(1)])
    assert report.accepted == 1 and report.spooled == 1
    assert json.loads(p.spool_path.read_text()) == event(1)
    handler.mode = "accepted"
    assert p.flush_spool().accepted == 1


def test_corrupt_spool_is_preserved_and_missing_token_safe(tmp_path, monkeypatch, server):
    p = publisher(tmp_path, monkeypatch, server[0], max_retries=0)
    p.spool_path.write_text('not-json\n' + json.dumps(event()) + '\n')
    assert p.flush_spool().spooled == 1
    assert p.spool_path.read_text() == 'not-json\n'
    monkeypatch.delenv("CG_VISION_TOKEN")
    with pytest.raises(ValueError, match="token"):
        Publisher(server[0], spool_path=p.spool_path)


def test_atomic_failure_retains_original_events(tmp_path, monkeypatch, server):
    import cyberguard_vision.io_utils as io
    p = publisher(tmp_path, monkeypatch, server[0], max_retries=0)
    p.spool_path.write_text(json.dumps(event()) + '\n')
    monkeypatch.setattr(io.os, "replace", lambda *args: (_ for _ in ()).throw(OSError("disk fault")))
    with pytest.raises(OSError):
        p.flush_spool()
    assert json.loads(p.spool_path.read_text()) == event()


def test_mixed_results_stale_counts_as_delivered(tmp_path, monkeypatch, server):
    url, handler = server
    handler.mode = "mixed"
    p = publisher(tmp_path, monkeypatch, url)
    report = p.publish([event(i) for i in range(4)])
    assert (report.accepted, report.duplicate, report.rejected, report.spooled) == (2, 1, 1, 0)


def test_timeout_retries_are_bounded_and_errors_are_not_printed(tmp_path, monkeypatch, capsys):
    import requests
    p = publisher(tmp_path, monkeypatch, "http://127.0.0.1:1", max_retries=2)
    calls, waits = [], []
    def timeout(*args, **kwargs):
        calls.append(1)
        raise requests.Timeout("unit-secret rtsp://user:secret@camera/live")
    monkeypatch.setattr(p._session, "post", timeout)
    p._sleep = waits.append
    assert p.publish([event()]).spooled == 1
    assert len(calls) == 3 and waits == [.5, 1]
    assert capsys.readouterr() == ("", "")


def test_concurrent_offline_publish_preserves_both_records(tmp_path, monkeypatch):
    import requests
    from concurrent.futures import ThreadPoolExecutor
    publishers = [publisher(tmp_path, monkeypatch, "http://127.0.0.1:1", max_retries=0) for _ in range(2)]
    def timeout(*args, **kwargs):
        raise requests.Timeout()
    for p in publishers:
        monkeypatch.setattr(p._session, "post", timeout)
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda pair: pair[1].publish([event(pair[0])]), enumerate(publishers)))
    records = [json.loads(line) for line in publishers[0].spool_path.read_text().splitlines()]
    assert {record["event_id"] for record in records} == {event(0)["event_id"], event(1)["event_id"]}
    assert sorted(r.spooled for r in results) == [1, 2]


@pytest.mark.parametrize("copies,status", [(2, "accepted"), (205, "duplicate")])
def test_duplicate_spool_copies_reconcile_one_unique_ack(tmp_path, monkeypatch, server, copies, status):
    import requests
    url, handler = server
    p = publisher(tmp_path, monkeypatch, url, max_retries=0)
    real_post = p._session.post
    def offline(*args, **kwargs):
        raise requests.ConnectionError()
    monkeypatch.setattr(p._session, "post", offline)
    if copies == 2:
        p.publish([event()])
        p.publish([event()])  # deterministic rerun while offline
    else:
        p.publish([event() for _ in range(copies)])
    assert len(p.spool_path.read_text().splitlines()) == copies
    monkeypatch.setattr(p._session, "post", real_post)
    handler.mode = status
    report = p.flush_spool()
    assert [len(body["observations"]) for _, body, _ in handler.calls] == [1]
    assert getattr(report, status) == 1  # delivery counts unique IDs, not disk copies
    assert report.spooled == 0 and p.spool_path.read_text() == ""


def test_conflicting_spool_payloads_are_retained_for_operator_repair(tmp_path, monkeypatch, server):
    url, handler = server
    p = publisher(tmp_path, monkeypatch, url, max_retries=0)
    conflicting = {**event(), "confidence": .5}
    records = [event(), event(1), conflicting, event()]
    p.spool_path.write_text("".join(json.dumps(e)+"\n" for e in records))
    report = p.flush_spool()
    assert [e["event_id"] for _, body, _ in handler.calls for e in body["observations"]] == [event(1)["event_id"]]
    assert report.accepted == 1 and report.spooled == 3 and report.conflicting_ids == 1
    assert [json.loads(line) for line in p.spool_path.read_text().splitlines()] == [event(), conflicting, event()]


def test_publish_checks_conflicts_against_existing_spool(tmp_path, monkeypatch, server):
    url, handler = server
    p = publisher(tmp_path, monkeypatch, url, max_retries=0)
    p.spool_path.write_text(json.dumps(event())+"\n")
    report = p.publish([{**event(), "occupancy": "EMPTY"}])
    assert handler.calls == []
    assert report.conflicting_ids == 1 and report.spooled == 2
    assert len(p.spool_path.read_text().splitlines()) == 2


def test_unique_request_with_repeated_response_id_remains_ambiguous(tmp_path, monkeypatch, server):
    url, handler = server
    handler.mode = "ambiguous"
    p = publisher(tmp_path, monkeypatch, url, max_retries=0)
    report = p.publish([event(), event()])
    assert len(handler.calls[0][1]["observations"]) == 1
    assert report.accepted == report.duplicate == 0 and report.spooled == 2


def test_terminal_rejection_reconciles_all_identical_copies(tmp_path, monkeypatch, server):
    url, handler = server
    handler.statuses = [422]
    p = publisher(tmp_path, monkeypatch, url, max_retries=0)
    report = p.publish([event(), event()])
    assert len(handler.calls[0][1]["observations"]) == 1
    assert report.rejected == 1 and report.spooled == 0
