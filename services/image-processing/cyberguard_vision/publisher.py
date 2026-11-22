"""At-least-once delivery; deterministic IDs make crash replay idempotent."""
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import datetime, timezone
import fcntl
import json
import os
from pathlib import Path
import random
import time
from urllib.parse import urlsplit, urlunsplit

import requests

from .config import identifier, number
from .io_utils import atomic_text, parse_datetime
from .tracker import StateChange

SOURCES = {"CAMERA", "VIDEO_DEMO", "SIMULATED"}
STATES = {"EMPTY", "OCCUPIED", "UNKNOWN"}


def make_event(camera_id, change: StateChange, observed_at: datetime, source) -> dict:
    identifier(camera_id, "camera_id")
    identifier(change.seat_id, "seat_id")
    if source not in SOURCES or change.occupancy not in STATES:
        raise ValueError("Invalid observation source or occupancy")
    number(change.confidence, "confidence", 0, 1)
    if not isinstance(observed_at, datetime) or observed_at.tzinfo is None or observed_at.utcoffset() is None:
        raise ValueError("observed_at must include an explicit timezone")
    observed_at = observed_at.astimezone(timezone.utc)
    epoch_delta = observed_at-datetime(1970, 1, 1, tzinfo=timezone.utc)
    milliseconds = (epoch_delta.days*86400+epoch_delta.seconds)*1000+epoch_delta.microseconds//1000
    return {
        "schema_version": "1.0",
        "event_id": f"{camera_id}-{change.seat_id}-{milliseconds}",
        "camera_id": camera_id,
        "seat_id": change.seat_id,
        "occupancy": change.occupancy,
        "confidence": change.confidence,
        "observed_at": observed_at.isoformat(timespec="milliseconds").replace("+00:00", "Z"),
        "source": source,
    }


def validate_event(event):
    """Mirror the shared schema without depending on a repository at install time."""
    import re
    required = {"schema_version", "event_id", "camera_id", "seat_id", "occupancy", "confidence", "observed_at", "source"}
    if not isinstance(event, dict) or set(event) != required or event["schema_version"] != "1.0":
        raise ValueError("Invalid observation structure")
    identifier(event["camera_id"], "camera_id")
    identifier(event["seat_id"], "seat_id")
    number(event["confidence"], "confidence", 0, 1)
    if (not isinstance(event["event_id"], str) or not re.fullmatch(r"[A-Za-z0-9._:-]{1,128}", event["event_id"])
            or event["source"] not in SOURCES or event["occupancy"] not in STATES):
        raise ValueError("Invalid observation fields")
    if not isinstance(event["observed_at"], str) or not re.search(r"(Z|[+-]\d{2}:\d{2})$", event["observed_at"]):
        raise ValueError("Invalid observation timestamp")
    parse_datetime(event["observed_at"])


@dataclass
class PublishReport:
    accepted: int = 0
    duplicate: int = 0
    rejected: int = 0
    spooled: int = 0
    conflicting_ids: int = 0  # Unique IDs requiring operator repair; all copies remain spooled.


class Publisher:
    def __init__(self, api_url, token_env="CG_VISION_TOKEN", spool_path="seat-events.spool.jsonl", max_retries=5,
                 *, timeout=(3.05, 10), sleep=time.sleep, jitter=random.random):
        try:
            parsed = urlsplit(api_url)
            if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment:
                raise ValueError()
            path = parsed.path.rstrip("/")
            if path.endswith("/internal/seat-observations"):
                pass
            elif path.endswith("/api/v1"):
                path += "/internal/seat-observations"
            elif not path:
                path = "/api/v1/internal/seat-observations"
            else:
                raise ValueError()
            self.endpoint = urlunsplit((parsed.scheme, parsed.netloc, path, "", ""))
        except (ValueError, TypeError, AttributeError):
            raise ValueError("Invalid API URL; use an origin, /api/v1 or the ingestion endpoint") from None
        if type(max_retries) is not int or not 0 <= max_retries <= 10:
            raise ValueError("max_retries must be an integer from 0 to 10")
        token = os.environ.get(token_env)
        if not token or not token.strip() or any(c in token for c in "\r\n"):
            raise ValueError("Service token environment variable is missing or invalid")
        self._headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
        self.spool_path = Path(spool_path)
        self.max_retries, self.timeout, self._sleep, self._jitter = max_retries, timeout, sleep, jitter
        self._session = requests.Session()

    def close(self):
        self._session.close()

    @contextmanager
    def _locked(self):
        self.spool_path.parent.mkdir(parents=True, exist_ok=True)
        fd = os.open(str(self.spool_path)+".lock", os.O_CREAT | os.O_RDWR, 0o600)
        try:
            fcntl.flock(fd, fcntl.LOCK_EX)
            yield
        finally:
            fcntl.flock(fd, fcntl.LOCK_UN)
            os.close(fd)

    def _read(self):
        if not self.spool_path.exists():
            return []
        records = []
        for line in self.spool_path.read_text(encoding="utf-8").splitlines(keepends=True):
            if not line.strip():
                continue
            try:
                event = json.loads(line)
                validate_event(event)
            except (ValueError, TypeError, KeyError):
                event = None  # Preserve damaged records for operator repair.
            records.append((line if line.endswith("\n") else line+"\n", event))
        return records

    def _send(self, events):
        pending = list(events)
        report = PublishReport()
        for attempt in range(self.max_retries+1):
            outcomes = None
            try:
                with self._session.post(self.endpoint, json={"observations": pending}, headers=self._headers,
                                        timeout=self.timeout, allow_redirects=False) as response:
                    if 400 <= response.status_code < 500:
                        report.rejected += len(pending)
                        return report, []
                    if 200 <= response.status_code < 300:
                        body = response.json()
                        results = body.get("results") if isinstance(body, dict) else None
                        if isinstance(results, list):
                            outcomes, repeated = {}, set()
                            for result in results:
                                if isinstance(result, dict) and isinstance(result.get("eventId"), str):
                                    key = result["eventId"]
                                    if key in outcomes:
                                        repeated.add(key)
                                    outcomes[key] = result.get("status")
                            for key in repeated:
                                outcomes.pop(key, None)
            except (requests.RequestException, ValueError):
                pass  # Never surface response bodies, token or credential-bearing URLs.
            unsent = []
            for event in pending:
                status = outcomes.get(event["event_id"]) if outcomes is not None else None
                if isinstance(status, str) and status in {"accepted", "stale"}:
                    report.accepted += 1  # stale is stored by the API, hence delivered.
                elif status == "duplicate":
                    report.duplicate += 1
                elif status == "rejected":
                    report.rejected += 1
                else:
                    unsent.append(event)
            pending = unsent
            if not pending:
                break
            if attempt < self.max_retries:
                self._sleep(min(30, .5*2**attempt)+.1*self._jitter())
        return report, pending

    def _deliver(self, records, send_ids=None):
        # Group across the entire spool before batching. The wire request must
        # contain one payload per ID, so one unambiguous acknowledgement can
        # reconcile every equivalent persisted copy, even across batch boundaries.
        groups = {}
        conflicts = set()
        for _, event in records:
            if event is None:
                continue
            key = event["event_id"]
            if key in groups and groups[key] != event:
                conflicts.add(key)
            else:
                groups.setdefault(key, event)
        report = PublishReport(conflicting_ids=len(conflicts))
        pending = [event for key, event in groups.items()
                   if key not in conflicts and (send_ids is None or key in send_ids)]
        retained_ids = set(groups)-{event["event_id"] for event in pending}
        for offset in range(0, len(pending), 100):
            batch = pending[offset:offset+100]
            current, unsent = self._send(batch)
            report.accepted += current.accepted
            report.duplicate += current.duplicate
            report.rejected += current.rejected
            retained_ids.update(event["event_id"] for event in unsent)
        retained = [record for record in records if record[1] is None or record[1]["event_id"] in retained_ids]
        return report, retained

    def publish(self, events: list[dict]) -> PublishReport:
        for event in events:
            validate_event(event)
        new = [(json.dumps(e, allow_nan=False, separators=(",", ":"))+"\n", e) for e in events]
        with self._locked():
            existing = self._read()
            # Persist before network I/O. A crash can resend IDs but cannot lose them.
            atomic_text(self.spool_path, "".join(line for line, _ in existing+new))
            report, retained = self._deliver(existing+new, send_ids={e["event_id"] for e in events})
            atomic_text(self.spool_path, "".join(line for line, _ in retained))
            report.spooled = len(retained)
            return report

    def flush_spool(self) -> PublishReport:
        with self._locked():
            records = self._read()
            report, retained = self._deliver(records)
            atomic_text(self.spool_path, "".join(line for line, _ in retained))
            report.spooled = len(retained)
            return report
