"""Run a file or RTSP stream through person detection and seat tracking."""
from contextlib import nullcontext
from datetime import datetime, timedelta, timezone
import hashlib
import json
from pathlib import Path
import time

import cv2

from .cli import ArgumentParser, fail
from .config import load_config, number
from .detector import FakeDetector, YoloPersonDetector, load_fake_detector
from .frames import is_stream, is_unusable, iter_frames
from .io_utils import atomic_text, atomic_writer, parse_datetime, write_jsonl
from .publisher import Publisher, make_event
from .roi import assign_people_to_seats
from .tracker import SeatStateTracker


def parser():
    p = ArgumentParser(description=__doc__)
    p.add_argument("--config", required=True)
    p.add_argument("--video", help="Override config source with a file or RTSP URI")
    p.add_argument("--start-at", help="Required for files: ISO 8601 with Z or explicit offset")
    p.add_argument("--detector", default="yolo", help="yolo, yolo:<local weights>, or fake:<JSON script>")
    p.add_argument("--model", default="yolov8n.pt", help="Explicitly provisioned local YOLO weights")
    p.add_argument("--device", default="cpu")
    p.add_argument("--api", help="API origin, /api/v1 base or full ingestion endpoint")
    p.add_argument("--spool", default="seat-events.spool.jsonl")
    p.add_argument("--dry-run", action="store_true")
    p.add_argument("--out", help="Atomic JSONL output; required for --dry-run")
    p.add_argument("--no-smoothing", action="store_true")
    p.add_argument("--heartbeat-seconds", type=float, default=10)
    p.add_argument("--display", action="store_true", help="Requires an OpenCV build with GUI support; q exits")
    p.add_argument("--max-frames", type=int, help="Bound sampled frames for an operational smoke check")
    return p


def run(args, *, detector=None):
    config = load_config(args.config)
    source = args.video or config.source
    stream = is_stream(source)
    if not stream and not args.start_at:
        raise ValueError("Video files require --start-at with explicit timezone")
    start = parse_datetime(args.start_at) if args.start_at else None
    number(args.heartbeat_seconds, "heartbeat_seconds", positive=True)
    if args.max_frames is not None and args.max_frames <= 0:
        raise ValueError("max_frames must be positive")
    if args.dry_run and not args.out:
        raise ValueError("--dry-run requires --out")
    if not args.dry_run and not args.api:
        raise ValueError("Use --api for delivery or --dry-run --out for local output")
    if detector is None:
        if args.detector.startswith("fake:"):
            detector = load_fake_detector(args.detector[5:])
        elif args.detector == "yolo" or args.detector.startswith("yolo:"):
            weights = args.detector[5:] if args.detector.startswith("yolo:") else args.model
            detector = YoloPersonDetector(weights, config.thresholds.person_conf, args.device)
        else:
            raise ValueError("Unknown detector; use yolo or fake:<file>")
    simulated = isinstance(detector, FakeDetector)
    event_source = "SIMULATED" if simulated else "CAMERA" if stream else "VIDEO_DEMO"
    tracker = SeatStateTracker([seat.seat_id for seat in config.seats], config.thresholds, not args.no_smoothing)
    publisher = None if args.dry_run else Publisher(args.api, spool_path=args.spool)
    summary = {"source": event_source, "processed_frames": 0, "usable_frames": 0, "failed_frames": 0,
               "unusable_frames": 0, "state_changes": 0, "heartbeats": 0, "events": 0,
               "accepted": 0, "duplicate": 0, "rejected": 0, "spooled": 0,
               "conflicting_ids": 0, "file_incomplete": False}
    processing = {"source_type": "stream" if stream else "file", "complete": None,
                  "termination_reason": None, "processed_start_s": None,
                  "processed_end_s": None, "end_inclusive": True, "last_usable_s": None}
    last_emitted = {}
    latency_sum = latency_max = 0.0
    started = time.perf_counter()

    def account(report):
        for field in ("accepted", "duplicate", "rejected"):
            summary[field] += getattr(report, field)
        summary["spooled"] = report.spooled
        summary["conflicting_ids"] = report.conflicting_ids

    frames = iter_frames(source, config.process_fps, config.frame_width)
    try:
        if publisher:
            account(publisher.flush_spool())
        with atomic_writer(args.out) if args.out else nullcontext(None) as output:
            for frame in frames:
                before = time.perf_counter()
                summary["processed_frames"] += 1
                usable = frame.ok and not is_unusable(frame.image, config.thresholds.min_frame_brightness)
                if not frame.ok:
                    summary["failed_frames"] += 1
                    if not stream:
                        processing["termination_reason"] = "file_decode_error"
                        processing["processed_end_s"] = frame.ts
                        processing["end_inclusive"] = False
                elif not usable:
                    summary["unusable_frames"] += 1
                if not stream and frame.ok:
                    if processing["processed_start_s"] is None:
                        processing["processed_start_s"] = frame.ts
                    processing["processed_end_s"] = frame.ts
                detections = None
                if usable:
                    summary["usable_frames"] += 1
                    if not stream:
                        processing["last_usable_s"] = frame.ts
                    if simulated:
                        detector.set_frame_index(frame.index)
                    boxes = [box for box in detector.detect(frame.image) if box.conf >= config.thresholds.person_conf]
                    h, w = frame.image.shape[:2]
                    detections = assign_people_to_seats(boxes, config.seats, w, h)
                changes = tracker.update(frame.ts, detections)
                summary["state_changes"] += len(changes)
                changed = {change.seat_id for change in changes}
                emissions = list(changes)
                for current in tracker.snapshot(frame.ts):
                    if current.seat_id not in changed and (current.seat_id not in last_emitted or frame.ts-last_emitted[current.seat_id] >= args.heartbeat_seconds-1e-8):
                        emissions.append(current)
                        summary["heartbeats"] += 1
                observed = datetime.fromtimestamp(frame.ts, timezone.utc) if stream else start+timedelta(seconds=frame.ts)
                events = [make_event(config.camera_id, change, observed, event_source) for change in emissions]
                for change in emissions:
                    last_emitted[change.seat_id] = frame.ts
                latency = time.perf_counter()-before
                latency_sum += latency
                latency_max = max(latency_max, latency)
                summary["events"] += len(events)
                if output is not None:
                    write_jsonl(output, events)
                if publisher and events:
                    account(publisher.publish(events))
                if not stream and not frame.ok:
                    break
                if args.display and frame.image is not None:
                    cv2.imshow(f"CyberGuard {event_source}", frame.image)
                    if cv2.waitKey(1) & 0xFF == ord("q"):
                        processing["termination_reason"] = "display_stop"
                        break
                if args.max_frames and summary["processed_frames"] >= args.max_frames:
                    processing["termination_reason"] = "frame_limit"
                    break
            else:
                processing["termination_reason"] = "stream_ended" if stream else "eof"
        if not stream:
            processing["complete"] = (processing["termination_reason"] == "eof"
                                      and processing["processed_start_s"] is not None)
            summary["file_incomplete"] = not processing["complete"]
        elapsed = time.perf_counter()-started
        count = summary["processed_frames"]
        summary.update(wall_seconds=elapsed, fps=count/elapsed if elapsed else 0,
                       latency_ms_mean=1000*latency_sum/count if count else 0, latency_ms_max=1000*latency_max)
        if args.out:
            metadata = {"video": None if stream else Path(source).name, "camera_id": config.camera_id,
                        "start_at": start.isoformat().replace("+00:00", "Z") if start else None,
                        "source": event_source, "smoothing": not args.no_smoothing,
                        "process_fps": config.process_fps, "summary": summary, "processing": processing,
                        "prediction_sha256": hashlib.sha256(Path(args.out).read_bytes()).hexdigest()}
            atomic_text(str(args.out)+".meta.json", json.dumps(metadata, indent=2, allow_nan=False)+"\n")
        return summary
    finally:
        frames.close()
        if publisher:
            publisher.close()
        if args.display:
            cv2.destroyAllWindows()


def main(argv=None):
    try:
        summary = run(parser().parse_args(argv))
        print(json.dumps(summary, allow_nan=False))
        return int(summary["file_incomplete"] or summary["usable_frames"] == 0
                   or summary["rejected"] > 0 or summary["spooled"] > 0)
    except ValueError as exc:
        return fail(str(exc))
    except (OSError, RuntimeError, cv2.error):
        return fail("Processing failed; check source availability, model, output access and display support")
    except KeyboardInterrupt:
        return fail("Interrupted; pending published events remain in the spool")


if __name__ == "__main__":
    raise SystemExit(main())
