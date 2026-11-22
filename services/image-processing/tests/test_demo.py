import json
from pathlib import Path
import subprocess
import sys

import cv2

from cyberguard_vision.demo import CAMERA, api_base, generate_assets


def test_visual_synthetic_video_and_script_cover_outage_and_seat_mismatch(tmp_path):
    assets = generate_assets(tmp_path)
    video = cv2.VideoCapture(assets["video"])
    try:
        assert video.isOpened() and video.get(cv2.CAP_PROP_FRAME_COUNT) == 400
        ok, image = video.read()
        assert ok and image.mean() > 12
        video.set(cv2.CAP_PROP_POS_FRAMES, 200)
        ok, image = video.read()
        assert ok and image.mean() < 1
    finally:
        video.release()
    boxes = json.loads(Path(assets["fake"]).read_text())
    assert boxes["0"] == []
    assert len(boxes["100"]) == 1 and len(boxes["300"]) == 2
    assert CAMERA == "cam-sim-demo"


def test_offline_demo_cli_needs_no_camera_weights_or_credentials(tmp_path):
    result = subprocess.run([sys.executable, "-m", "cyberguard_vision.demo", "--workdir", str(tmp_path)], text=True, capture_output=True, timeout=15, cwd=Path(__file__).resolve().parents[1])
    assert result.returncode == 0, result.stderr
    report = json.loads(result.stdout)
    assert report["source"] == "SIMULATED" and report["mode"] == "OFFLINE"
    assert report["real_model_evaluation_complete"] is False
    assert report["pipeline"]["processed_frames"] == 200
    events = [json.loads(line) for line in Path(report["assets"]["out"]).read_text().splitlines()]
    assert all(event["source"] == "SIMULATED" for event in events)
    assert next(e for e in reversed(events) if e["seat_id"] == "S-09")["occupancy"] == "OCCUPIED"


def test_api_base_rejects_credentials_and_normalizes():
    assert api_base("http://localhost:3000") == "http://localhost:3000/api/v1"
    assert api_base("http://localhost:3000/api/v1/") == "http://localhost:3000/api/v1"
    import pytest
    with pytest.raises(ValueError):
        api_base("http://user:private@localhost:3000")
