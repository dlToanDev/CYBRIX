"""A visibly synthetic room video, scripted person boxes and an optional live demo.

No camera, YOLO weights or private footage is needed. Every event is SIMULATED.
The live demo configures cam-sim-demo for S-08/S-09; sessions and money are untouched.
"""
from datetime import datetime, timedelta, timezone
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from urllib.parse import urlsplit

import cv2
import numpy as np
import requests
import yaml

from .cli import ArgumentParser, fail
from .io_utils import atomic_text
from .publisher import Publisher, make_event
from .tracker import StateChange

CAMERA = "cam-sim-demo"
POLYGONS = {"S-08": [[0, 0], [.45, 0], [.45, 1], [0, 1]],
            "S-09": [[.55, 0], [1, 0], [1, 1], [.55, 1]]}


def generate_assets(workdir):
    workdir = Path(workdir)
    workdir.mkdir(parents=True, exist_ok=True)
    video, fake, config = (workdir / name for name in ("simulated-room.avi", "boxes.json", "camera.yaml"))
    writer = cv2.VideoWriter(str(video), cv2.VideoWriter_fourcc(*"MJPG"), 10, (640, 360))
    if not writer.isOpened():
        raise ValueError("Cannot create synthetic MJPG video")
    script = {}
    try:
        for index in range(400):
            ts = index / 10
            image = np.full((360, 640, 3), (45, 38, 30), dtype=np.uint8)
            boxes = []
            black = 18 <= ts < 24
            for seat, left, occupied in [("S-08", 20, 5 <= ts < 15 or 25 <= ts < 35), ("S-09", 370, ts >= 20)]:
                cv2.rectangle(image, (left, 60), (left + 230, 290), (110, 110, 110), 2)
                cv2.rectangle(image, (left + 50, 80), (left + 180, 130), (180, 140, 60), -1)
                cv2.rectangle(image, (left + 70, 190), (left + 160, 280), (65, 65, 100), -1)
                cv2.putText(image, seat, (left + 60, 320), cv2.FONT_HERSHEY_SIMPLEX, .7, (230, 230, 230), 2)
                if occupied:
                    center = left + 115
                    cv2.circle(image, (center, 165), 24, (30, 190, 245), -1)
                    cv2.ellipse(image, (center, 225), (40, 45), 0, 0, 360, (90, 200, 100), -1)
                    boxes.append([center - 42, 138, center + 42, 280, .95])
            cv2.putText(image, f"SIMULATED - {ts:.1f}s - scripted detector", (12, 30), cv2.FONT_HERSHEY_SIMPLEX, .55, (250, 250, 250), 1)
            writer.write(np.zeros_like(image) if black else image)
            script[str(index)] = boxes
    finally:
        writer.release()
    atomic_text(fake, json.dumps(script))
    atomic_text(config, yaml.safe_dump({"camera_id": CAMERA, "source": str(video.resolve()), "frame_width": 640, "process_fps": 5,
        "seats": [{"seat_id": seat, "polygon": polygon} for seat, polygon in POLYGONS.items()]}))
    return {"video": str(video.resolve()), "fake": str(fake.resolve()), "config": str(config.resolve()), "out": str((workdir / "observations.jsonl").resolve())}


def api_base(origin):
    parsed = urlsplit(origin)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname or parsed.username or parsed.password or parsed.query or parsed.fragment:
        raise ValueError("Invalid demo API URL")
    if parsed.path.rstrip("/") not in {"", "/api/v1"}:
        raise ValueError("Use an API origin or /api/v1 base")
    return origin.rstrip("/") + ("" if parsed.path.rstrip("/") else "/api/v1")


def configure_demo(base):
    password = os.environ.get("SEED_ADMIN_PASSWORD")
    if not password or not os.environ.get("CG_VISION_TOKEN"):
        raise ValueError("Live demo requires SEED_ADMIN_PASSWORD and CG_VISION_TOKEN")
    session = requests.Session()
    try:
        def call(method, path, body=None):
            headers = {"X-CSRF-Token": session.cookies.get("cg_csrf", "")}
            response = session.request(method, base + path, json=body, headers=headers, timeout=10, allow_redirects=False)
            if not 200 <= response.status_code < 300:
                raise ValueError(f"Demo setup API request failed ({response.status_code})")
            return response.json() if response.content else None
        call("POST", "/auth/login", {"username": os.environ.get("CG_DEMO_ADMIN", "admin"), "password": password})
        cameras = call("GET", "/cameras")
        camera = next((c for c in cameras if c["code"] == CAMERA), None)
        if camera and camera["sourceType"] != "SIMULATED":
            raise ValueError("Dedicated demo camera code belongs to a different source")
        if camera:
            call("PATCH", f'/cameras/{camera["id"]}', {"status": "ACTIVE"})
        else:
            camera = call("POST", "/cameras", {"code": CAMERA, "name": "Video tổng hợp DEMO", "sourceType": "SIMULATED", "sourceRef": "SIMULATED"})
        seats = {s["seatCode"]: s["seatId"] for s in call("GET", "/seat-states")}
        for seat, polygon in POLYGONS.items():
            if seat not in seats:
                raise ValueError("Demo seats S-08/S-09 require the local operations seed")
            call("PUT", "/camera-seat-regions", {"cameraId": camera["id"], "seatId": seats[seat], "polygon": polygon})
        call("POST", "/auth/logout")
    finally:
        session.close()


def main(argv=None):
    publisher = None
    try:
        parser = ArgumentParser(description=__doc__)
        parser.add_argument("--workdir", default="tmp/vision-demo")
        parser.add_argument("--api", default=os.environ.get("CG_API_URL", "http://localhost:3000"))
        parser.add_argument("--live", action="store_true", help="Configure dedicated DEMO camera and publish; no session/money changes")
        parser.add_argument("--duration", type=float, default=120, help="Keep live heartbeat for this many seconds; Ctrl+C demonstrates signal loss")
        args = parser.parse_args(argv)
        if not 0 <= args.duration <= 3600:
            raise ValueError("duration must be between 0 and 3600 seconds")
        base = api_base(args.api)
        if args.live:
            configure_demo(base)
        assets = generate_assets(args.workdir)
        # Backdated accelerated replay is explicit: allows the unchanged 180s monitor
        # threshold to be demonstrated quickly; generated media time is not wall time.
        start = datetime.now(timezone.utc) - timedelta(seconds=240)
        command = [sys.executable, "-m", "cyberguard_vision.run", "--config", assets["config"], "--video", assets["video"],
                   "--detector", "fake:" + assets["fake"], "--start-at", start.isoformat(), "--dry-run", "--out", assets["out"]]
        result = subprocess.run(command, capture_output=True, text=True, check=False)
        if result.returncode:
            raise ValueError("Synthetic video pipeline failed")
        report = {"source": "SIMULATED", "real_model_evaluation_complete": False, "assets": assets, "pipeline": json.loads(result.stdout),
                  "mode": "LIVE accelerated historical replay" if args.live else "OFFLINE", "time_offset_seconds": 240}
        if not args.live:
            print(json.dumps(report, ensure_ascii=False))
            return 0
        events = [json.loads(line) for line in Path(assets["out"]).read_text().splitlines() if line.strip()]
        publisher = Publisher(base, spool_path=str(Path(args.workdir) / "spool.jsonl"), max_retries=1)
        current = publisher.flush_spool()
        if current.spooled or current.rejected:
            raise ValueError("Demo spool needs operator attention")
        delivery = publisher.publish(events)
        if delivery.rejected or delivery.spooled:
            raise ValueError("Some synthetic observations were not delivered")
        report["delivery"] = {"accepted": delivery.accepted, "duplicate": delivery.duplicate}
        print(json.dumps(report, ensure_ascii=False), flush=True)
        print("SIMULATED: open /floor and /cameras. S-09 stays occupied without a demo-created session. Stop to demonstrate UNKNOWN after camera timeout.", flush=True)
        latest = {event["seat_id"]: event for event in events}
        deadline = time.monotonic() + args.duration
        while time.monotonic() < deadline:
            for seat, event in latest.items():
                current = publisher.publish([make_event(CAMERA, StateChange(seat, event["occupancy"], event["confidence"], 0), datetime.now(timezone.utc), "SIMULATED")])
                if current.rejected or current.spooled:
                    raise ValueError("Demo heartbeat could not be delivered")
            time.sleep(min(10, max(0, deadline-time.monotonic())))
        return 0
    except KeyboardInterrupt:
        print("SIMULATED demo stopped; backend will mark camera stale after its configured timeout.")
        return 0
    except (ValueError, requests.RequestException, OSError, json.JSONDecodeError):
        return fail("Demo failed; check API readiness, local admin/service env and output directory. No real detector is required.")
    finally:
        if publisher:
            publisher.close()


if __name__ == "__main__":
    raise SystemExit(main())
