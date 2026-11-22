"""Validate or edit normalized seat polygons; GUI editing is optional."""
from dataclasses import asdict
import json

import cv2
import numpy as np
import yaml

from .cli import ArgumentParser, fail
from .config import SeatRoi, load_config
from .frames import iter_frames
from .io_utils import atomic_text


def _interactive(config, video, seat_id):
    frames = iter_frames(video or config.source, config.process_fps, config.frame_width)
    try:
        frame = next(frames)
    finally:
        frames.close()
    if not frame.ok:
        raise ValueError("Cannot obtain a frame for ROI editing")
    image = frame.image
    height, width = image.shape[:2]
    points = []
    window = "ROI: click vertices; u undo; c clear; Enter save; q cancel"
    def click(event, x, y, flags, param):
        if event == cv2.EVENT_LBUTTONDOWN:
            points.append((min(1, max(0, x/width)), min(1, max(0, y/height))))
    try:
        cv2.namedWindow(window)
        cv2.setMouseCallback(window, click)
        while True:
            preview = image.copy()
            for seat in config.seats:
                polygon = np.array([(round(x*width), round(y*height)) for x, y in seat.polygon], np.int32)
                cv2.polylines(preview, [polygon], True, (80, 180, 80), 1)
                cv2.putText(preview, seat.seat_id, tuple(polygon[0]), cv2.FONT_HERSHEY_SIMPLEX, .5, (80, 180, 80), 1)
            if points:
                polygon = np.array([(round(x*width), round(y*height)) for x, y in points], np.int32)
                cv2.polylines(preview, [polygon], len(points) >= 3, (0, 180, 255), 2)
            cv2.imshow(window, preview)
            key = cv2.waitKey(20) & 0xFF
            if key in (10, 13):
                return SeatRoi(seat_id, points)
            if key in (ord("q"), 27):
                raise ValueError("ROI edit cancelled")
            if key == ord("u") and points:
                points.pop()
            if key == ord("c"):
                points.clear()
    finally:
        cv2.destroyAllWindows()


def main(argv=None):
    try:
        p = ArgumentParser(description=__doc__)
        p.add_argument("--config", required=True)
        p.add_argument("--validate-only", action="store_true")
        p.add_argument("--seat-id")
        p.add_argument("--polygon", help="Headless normalized points: '0,0;1,0;1,1;0,1'")
        p.add_argument("--video", help="Frame source for interactive mode; never saved")
        p.add_argument("--out", help="Validated YAML destination")
        args = p.parse_args(argv)
        config = load_config(args.config)
        if args.validate_only:
            print(json.dumps({"valid": True, "seats": len(config.seats)}))
            return 0
        if not args.seat_id or not args.out:
            raise ValueError("Editing requires --seat-id and --out")
        seat = SeatRoi(args.seat_id, [tuple(map(float, point.split(","))) for point in args.polygon.split(";")]) if args.polygon else _interactive(config, args.video, args.seat_id)
        data = asdict(config)
        data["seats"] = [asdict(seat) if s.seat_id == seat.seat_id else asdict(s) for s in config.seats]
        if all(s.seat_id != seat.seat_id for s in config.seats):
            data["seats"].append(asdict(seat))
        for item in data["seats"]:
            item["polygon"] = [list(point) for point in item["polygon"]]
        atomic_text(args.out, yaml.safe_dump(data, sort_keys=False))
        print(json.dumps({"valid": True, "seat_id": seat.seat_id}))
        return 0
    except ValueError:
        return fail("Invalid ROI input; use valid normalized simple polygons, seat IDs and output settings")
    except (OSError, cv2.error):
        return fail("ROI operation failed; check files and GUI support or use --polygon/--validate-only")


if __name__ == "__main__":
    raise SystemExit(main())
