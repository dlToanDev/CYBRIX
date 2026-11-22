"""Generate clearly labelled SIMULATED observations, then deliberately go silent."""
from datetime import timedelta
import json
import math
from pathlib import Path

import yaml

from .cli import ArgumentParser, fail
from .config import identifier, number
from .io_utils import atomic_writer, parse_datetime, write_jsonl
from .publisher import make_event
from .tracker import StateChange


def scenario_events(path, start_at=None):
    try:
        data = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
        camera = identifier(data["camera_id"], "camera_id")
        start = parse_datetime(start_at or data["start_at"])
        heartbeat = number(data.get("heartbeat_seconds", 10), "heartbeat_seconds", positive=True)
        silence = number(data["silent_at_s"], "silent_at_s", positive=True)
        seats = data["seats"]
        if not isinstance(seats, list) or not seats or len(set(seats)) != len(seats):
            raise ValueError("Scenario seats must be nonempty and unique")
        for seat in seats:
            identifier(seat, "seat_id")
        timeline = data["timeline"]
        schedule = {}
        for item in timeline:
            ts = number(item["at_s"], "at_s", 0, silence)
            if ts >= silence or item["seat_id"] not in seats:
                raise ValueError("Timeline must precede silence and reference configured seats")
            change = StateChange(item["seat_id"], item["occupancy"], item["confidence"], ts)
            make_event(camera, change, start+timedelta(seconds=ts), "SIMULATED")
            changes = schedule.setdefault(ts, {})
            if change.seat_id in changes:
                raise ValueError("Scenario contains simultaneous changes for one seat")
            changes[change.seat_id] = change
        # Heartbeats are on a fixed clock; transitions replace heartbeats at the same instant.
        for index in range(math.ceil(silence/heartbeat)):
            schedule.setdefault(index*heartbeat, {})
        states = {seat: StateChange(seat, "UNKNOWN", 0, 0) for seat in seats}
        events = []
        for ts in sorted(schedule):
            changes = schedule[ts]
            states.update(changes)
            beat = math.isclose(ts/heartbeat, round(ts/heartbeat), abs_tol=1e-8)
            for seat in seats:
                if beat or seat in changes:
                    events.append(make_event(camera, states[seat], start+timedelta(seconds=ts), "SIMULATED"))
        return events
    except (OSError, yaml.YAMLError, TypeError, KeyError, AttributeError):
        raise ValueError("Cannot load scenario; check YAML structure and fields") from None


def main(argv=None):
    try:
        p = ArgumentParser(description=__doc__)
        p.add_argument("--scenario", required=True)
        p.add_argument("--out", required=True)
        p.add_argument("--start-at", help="Override historical example time; use a recent explicit UTC time for live API demos")
        args = p.parse_args(argv)
        events = scenario_events(args.scenario, args.start_at)
        with atomic_writer(args.out) as output:
            write_jsonl(output, events)
        print(json.dumps({"source": "SIMULATED", "events": len(events), "silence": "No events at or after silent_at_s"}))
        return 0
    except ValueError as exc:
        return fail(str(exc))
    except OSError:
        return fail("Cannot write simulation output")


if __name__ == "__main__":
    raise SystemExit(main())
