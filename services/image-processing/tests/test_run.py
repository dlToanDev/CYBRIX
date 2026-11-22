import json
from pathlib import Path
import subprocess
import sys

import cv2
import numpy as np
import pytest
import yaml


@pytest.fixture
def inputs(tmp_path):
    video = tmp_path / "synthetic.avi"
    writer = cv2.VideoWriter(str(video), cv2.VideoWriter_fourcc(*"MJPG"), 5, (100, 80))
    assert writer.isOpened()
    for i in range(65):
        writer.write(np.full((80, 100, 3), 100, dtype=np.uint8))
    writer.release()
    config = tmp_path / "cam.yaml"
    config.write_text(yaml.safe_dump({"camera_id": "cam-a", "source": str(video), "frame_width": 100,
        "seats": [{"seat_id": "S-08", "polygon": [[0, 0], [1, 0], [1, 1], [0, 1]]}]}))
    fake = tmp_path / "fake.json"
    fake.write_text(json.dumps({str(i): [[10, 10, 80, 70, .9]] for i in range(65)}))
    return config, video, fake


def invoke(module, *args):
    return subprocess.run([sys.executable, "-m", f"cyberguard_vision.{module}", *map(str, args)],
        cwd=Path(__file__).resolve().parents[1], text=True, capture_output=True)


def test_dry_run_fake_is_simulated_and_heartbeat(inputs, tmp_path):
    config, video, fake = inputs
    out = tmp_path / "events.jsonl"
    args = ["--config", config, "--video", video, "--start-at", "2026-11-22T10:00:00+07:00", "--detector", f"fake:{fake}", "--dry-run", "--out", out]
    result = invoke("run", *args)
    assert result.returncode == 0, result.stderr
    events = [json.loads(line) for line in out.read_text().splitlines()]
    assert len(events) == 2  # one state change, then ten-second heartbeat
    assert all(e["source"] == "SIMULATED" and e["occupancy"] == "OCCUPIED" for e in events)
    assert events[0]["observed_at"] == "2026-11-22T03:00:00.000Z"
    assert events[1]["observed_at"] == "2026-11-22T03:00:10.000Z"
    assert json.loads(result.stdout)["state_changes"] == 1
    before = out.read_bytes()
    assert invoke("run", *args).returncode == 0
    assert out.read_bytes() == before


def test_missing_timezone_and_source_failure_are_sanitized(inputs, tmp_path):
    config, video, fake = inputs
    result = invoke("run", "--config", config, "--start-at", "2026-11-22T03:00:00", "--dry-run", "--out", tmp_path / "x")
    assert result.returncode == 1 and "timezone" in result.stderr
    result = invoke("run", "--config", config, "--video", "rtsp://user:secret@camera/live", "--detector", f"fake:{fake}", "--dry-run", "--out", tmp_path / "x", "--max-frames", "1")
    assert "secret" not in result.stdout + result.stderr
    assert result.returncode == 1


def test_simulate_scenario_and_silence(tmp_path):
    scenario = Path(__file__).resolve().parents[3] / "datasets/synthetic/seat-scenario-demo.yaml"
    out = tmp_path / "simulated.jsonl"
    result = invoke("simulate", "--scenario", scenario, "--out", out)
    assert result.returncode == 0, result.stderr
    events = [json.loads(line) for line in out.read_text().splitlines()]
    assert all(e["source"] == "SIMULATED" for e in events)
    assert any(e["seat_id"] == "S-08" and e["occupancy"] == "OCCUPIED" and "03:00:10" in e["observed_at"] for e in events)
    assert any(e["seat_id"] == "S-09" and e["occupancy"] == "OCCUPIED" and "03:00:20" in e["observed_at"] for e in events)
    assert max(e["observed_at"] for e in events) < "2026-11-22T03:05:00.000Z"


def test_roi_tool_headless_validation(inputs, tmp_path):
    config, _, _ = inputs
    result = invoke("roi_tool", "--config", config, "--validate-only")
    assert result.returncode == 0, result.stderr
    out = tmp_path / "updated.yaml"
    result = invoke("roi_tool", "--config", config, "--seat-id", "S-08", "--polygon", "0,0;1,1;0,1;1,0", "--out", out)
    assert result.returncode == 1 and not out.exists()
    result = invoke("roi_tool", "--config", config, "--seat-id", "S-08", "--polygon", "0,0;1,0;1,1;0,1", "--out", out)
    assert result.returncode == 0 and out.exists(), result.stderr
    assert invoke("roi_tool", "--config", out, "--validate-only").returncode == 0


def test_black_frames_emit_unknown_not_empty_after_timeout(inputs, tmp_path):
    config, video, fake = inputs
    writer = cv2.VideoWriter(str(video), cv2.VideoWriter_fourcc(*"MJPG"), 5, (100, 80))
    for index in range(40):
        writer.write(np.full((80, 100, 3), 100 if index < 5 else 0, dtype=np.uint8))
    writer.release()
    out = tmp_path / "black.jsonl"
    result = invoke("run", "--config", config, "--start-at", "2026-11-22T03:00:00Z", "--detector", f"fake:{fake}", "--dry-run", "--out", out)
    assert result.returncode == 0, result.stderr
    events = [json.loads(line) for line in out.read_text().splitlines()]
    assert [event["occupancy"] for event in events] == ["OCCUPIED", "UNKNOWN"]
    assert events[1]["confidence"] == 0


def test_changed_seat_does_not_suppress_other_seat_heartbeat(monkeypatch, tmp_path):
    from cyberguard_vision import run
    from cyberguard_vision.detector import FakeDetector
    from cyberguard_vision.frames import Frame
    config = tmp_path / "two.yaml"
    config.write_text(yaml.safe_dump({"camera_id": "cam-a", "source": "synthetic.avi", "frame_width": 100,
        "seats": [{"seat_id": seat, "polygon": polygon} for seat, polygon in [
            ("S-08", [[0, 0], [.5, 0], [.5, 1], [0, 1]]),
            ("S-09", [[.5, 0], [1, 0], [1, 1], [.5, 1]])]]}))
    def frames(*args):
        for index in range(11):
            yield Frame(index, index, np.full((80, 100, 3), 100, dtype=np.uint8), True)
    monkeypatch.setattr(run, "iter_frames", frames)
    from cyberguard_vision.roi import Box
    detector = FakeDetector({i: [Box(1, 1, 40, 70, .9)] for i in range(1, 11, 2)})
    out = tmp_path / "two.jsonl"
    args = run.parser().parse_args(["--config", str(config), "--start-at", "2026-11-22T03:00:00Z", "--no-smoothing", "--dry-run", "--out", str(out)])
    summary = run.run(args, detector=detector)
    events = [json.loads(line) for line in out.read_text().splitlines()]
    assert summary["state_changes"] == 12
    assert len([event for event in events if event["seat_id"] == "S-09"]) == 2


@pytest.mark.parametrize("advertised_count,exit_code", [(20, 1), (5, 0)])
def test_file_decode_failure_vs_normal_eof(inputs, tmp_path, monkeypatch, capsys, advertised_count, exit_code):
    from cyberguard_vision import frames, run
    from cyberguard_vision.evaluate import evaluate
    config, video, fake = inputs
    class Capture:
        index = 0
        def isOpened(self): return True
        def get(self, prop):
            return 5 if prop == cv2.CAP_PROP_FPS else advertised_count
        def read(self):
            if self.index == 5:
                return False, None
            self.index += 1
            return True, np.full((80, 100, 3), 100, dtype=np.uint8)
        def release(self): pass
    monkeypatch.setattr(frames, "_open_capture", lambda source: Capture())
    out = tmp_path / "incomplete.jsonl"
    actual = run.main(["--config", str(config), "--video", str(video), "--start-at", "2026-11-22T03:00:00Z",
                       "--detector", f"fake:{fake}", "--dry-run", "--out", str(out)])
    summary = json.loads(capsys.readouterr().out)
    assert actual == exit_code
    metadata = json.loads(Path(str(out)+".meta.json").read_text())
    processing = metadata["processing"]
    assert processing["complete"] is (exit_code == 0)
    assert processing["termination_reason"] == ("file_decode_error" if exit_code else "eof")
    assert processing["processed_start_s"] == 0 and processing["last_usable_s"] == pytest.approx(.8)
    assert summary["file_incomplete"] is (exit_code == 1)
    if exit_code:
        assert processing["processed_end_s"] == 1 and processing["end_inclusive"] is False
        labels = tmp_path / "truncated-labels.csv"
        labels.write_text(f"video,seat_id,start_s,end_s,label,split\n{video.name},S-08,0,4,OCCUPIED,test\n")
        with pytest.raises(ValueError, match="incomplete"):
            evaluate(out, labels, split="test")


def test_limited_file_records_incomplete_extent(inputs, tmp_path):
    config, _, fake = inputs
    out = tmp_path / "limited.jsonl"
    result = invoke("run", "--config", config, "--start-at", "2026-11-22T03:00:00Z", "--detector", f"fake:{fake}",
                    "--dry-run", "--out", out, "--max-frames", "2")
    assert result.returncode == 1
    processing = json.loads(Path(str(out)+".meta.json").read_text())["processing"]
    assert processing["complete"] is False and processing["termination_reason"] == "frame_limit"
    assert processing["processed_end_s"] == pytest.approx(.2)


def test_stream_read_failure_can_recover_without_file_failure(inputs, tmp_path, monkeypatch, capsys):
    from cyberguard_vision import run
    from cyberguard_vision.frames import Frame
    config, _, fake = inputs
    def frames(*args):
        yield Frame(0, 1700000000, np.full((80, 100, 3), 100, dtype=np.uint8), True)
        yield Frame(1, 1700000001, None, False)
        yield Frame(2, 1700000002, np.full((80, 100, 3), 100, dtype=np.uint8), True)
    monkeypatch.setattr(run, "iter_frames", frames)
    out = tmp_path / "recovered.jsonl"
    assert run.main(["--config", str(config), "--video", "rtsp://user:secret@camera/live", "--detector", f"fake:{fake}",
                     "--dry-run", "--out", str(out), "--max-frames", "3"]) == 0
    summary = json.loads(capsys.readouterr().out)
    assert summary["failed_frames"] == 1 and summary["file_incomplete"] is False
    processing = json.loads(Path(str(out)+".meta.json").read_text())["processing"]
    assert processing["source_type"] == "stream" and processing["complete"] is None
