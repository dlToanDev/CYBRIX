import cv2
import numpy as np
import pytest

from cyberguard_vision.frames import is_unusable, iter_frames


@pytest.fixture
def video(tmp_path):
    path = tmp_path / "synthetic.avi"
    writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*"MJPG"), 10, (100, 80))
    assert writer.isOpened()
    for i in range(30):
        writer.write(np.full((80, 100, 3), 0 if i < 10 else 100, dtype=np.uint8))
    writer.release()
    return path


def test_video_sampling_brightness_and_resize(video):
    frames = list(iter_frames(str(video), 5, 200))
    assert len(frames) == 15
    assert [f.index for f in frames] == list(range(0, 30, 2))
    assert frames[-1].ts == pytest.approx(2.8)
    assert all(f.ok and f.image.shape == (160, 200, 3) for f in frames)
    assert sum(is_unusable(f.image) for f in frames) == 5
    assert is_unusable(None)
    assert is_unusable(np.full((2, 2, 3), 20, dtype=np.uint8), 21)


def test_missing_source_is_failed_frame(tmp_path):
    frames = list(iter_frames(str(tmp_path / "absent.avi"), 5, 100))
    assert len(frames) == 1 and not frames[0].ok and frames[0].image is None


def test_rtsp_reconnect_backoff_and_error_frames(monkeypatch):
    import cyberguard_vision.frames as module
    class Broken:
        def isOpened(self): return False
        def release(self): pass
    waits, opens, clock = [], [], [0]
    def open_capture(source):
        opens.append(clock[0])
        return Broken()
    def sleep(seconds):
        waits.append(seconds)
        clock[0] += seconds
    monkeypatch.setattr(module, "_open_capture", open_capture)
    monkeypatch.setattr(module.time, "sleep", sleep)
    monkeypatch.setattr(module.time, "time", lambda: clock[0])
    iterator = iter_frames("rtsp://user:secret@camera/live", 5, 100)
    frames = []
    while len(opens) < 8:
        frames.append(next(iterator))
    iterator.close()
    assert all(not f.ok and f.image is None for f in frames)
    assert opens == [0, 1, 3, 7, 15, 31, 61, 91]
    assert all(wait <= 1 for wait in waits)
    assert max(b.ts-a.ts for a, b in zip(frames, frames[1:])) <= 1


def test_invalid_fps():
    with pytest.raises(ValueError):
        list(iter_frames("unused", 0, 100))
