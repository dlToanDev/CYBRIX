"""Reproduce the SIMULATED baseline/smoothing measurement without model weights.

Run from the repository root with PYTHONPATH=services/image-processing.
Only generated grayscale video and scripted boxes are used; these are NOT
person-detector accuracy measurements and do not satisfy real-video evaluation.
"""
import argparse
import csv
from dataclasses import asdict
import json
from pathlib import Path
import platform
import subprocess
import sys

import cv2
import numpy as np
import yaml

from cyberguard_vision.evaluate import evaluate
from cyberguard_vision.io_utils import atomic_text


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workdir", type=Path, required=True)
    parser.add_argument("--results", type=Path, required=True)
    args = parser.parse_args()
    args.workdir.mkdir(parents=True, exist_ok=True)
    args.results.mkdir(parents=True, exist_ok=True)
    video = args.workdir / "synthetic-seat.avi"
    writer = cv2.VideoWriter(str(video), cv2.VideoWriter_fourcc(*"MJPG"), 10, (320, 240))
    if not writer.isOpened():
        raise RuntimeError("MJPG writer unavailable")
    script = {}
    try:
        for index in range(400):
            ts = index/10
            black = 18 <= ts < 24
            writer.write(np.full((240, 320, 3), 0 if black else 100, dtype=np.uint8))
            present = 5 <= ts < 15 or 25 <= ts < 35
            if index in {80, 84, 270, 290}:
                present = False
            if index in {10, 14, 160, 360}:
                present = True
            # A second aisle box is outside both ROIs and must never occupy S-09.
            script[str(index)] = ([[20, 20, 120, 220, .9]] if present else [])+[[145, 20, 175, 220, .95]]
    finally:
        writer.release()
    fake = args.workdir / "fake.json"
    atomic_text(fake, json.dumps(script))
    config = args.workdir / "cam.yaml"
    atomic_text(config, yaml.safe_dump({"camera_id": "cam-a", "source": str(video), "frame_width": 320,
        "seats": [{"seat_id": "S-08", "polygon": [[0, 0], [.45, 0], [.45, 1], [0, 1]]},
                  {"seat_id": "S-09", "polygon": [[.55, 0], [1, 0], [1, 1], [.55, 1]]}]}))
    labels = args.workdir / "labels.csv"
    with labels.open("w", newline="") as handle:
        rows = csv.writer(handle)
        rows.writerow(["video", "seat_id", "start_s", "end_s", "label", "split"])
        for start, end, state in [(0, 5, "EMPTY"), (5, 15, "OCCUPIED"), (15, 25, "EMPTY"), (25, 35, "OCCUPIED"), (35, 40, "EMPTY")]:
            rows.writerow([video.name, "S-08", start, end, state, "test"])
        rows.writerow([video.name, "S-09", 0, 40, "EMPTY", "test"])
    runs = {}
    for name, extra in [("baseline", ["--no-smoothing"]), ("smoothing", [])]:
        output = args.workdir / f"{name}.jsonl"
        command = [sys.executable, "-m", "cyberguard_vision.run", "--config", str(config), "--video", str(video),
                   "--start-at", "2026-11-22T03:00:00Z", "--detector", f"fake:{fake}", "--dry-run", "--out", str(output), *extra]
        completed = subprocess.run(command, text=True, capture_output=True, check=True)
        summary = json.loads(completed.stdout)
        report = evaluate(output, labels, split="test")
        payload = {"source": "SIMULATED", "real_model_evaluation_complete": False,
                   "measurement": "Generated 40s MJPG grayscale video, 2 seats, scripted boxes, 6s black segment; no real person inference",
                   "report": asdict(report), "runtime": summary}
        atomic_text(args.results / f"synthetic-{name}.json", json.dumps(payload, indent=2, allow_nan=False)+"\n")
        runs[name] = payload
    cpu = platform.processor()
    cpuinfo = Path("/proc/cpuinfo")
    if cpuinfo.exists():
        cpu = next((line.split(":", 1)[1].strip() for line in cpuinfo.read_text().splitlines() if line.startswith("model name")), cpu)
    environment = {"cpu": cpu, "python": platform.python_version(), "opencv": cv2.__version__, "numpy": np.__version__,
                   "platform": platform.platform(), "accelerator": "none (FakeDetector)",
                   "timing": "fps=sampled frames/wall time including decode/output; latency=detect+mapping+tracker+event construction, excludes decode and publishing",
                   "limitations": "Single untuned synthetic test video; no owned labelled real video, no YOLO, no train/test accuracy claim"}
    atomic_text(args.results / "synthetic-environment.json", json.dumps(environment, indent=2)+"\n")
    for name, payload in runs.items():
        print(name, json.dumps({"confusion": payload["report"]["confusion"], "unknown_rate": payload["report"]["unknown_rate"],
                               "fps": payload["runtime"]["fps"], "latency_ms_mean": payload["runtime"]["latency_ms_mean"]}))


if __name__ == "__main__":
    main()
