"""Bounded capture timeouts, deterministic file sampling and RTSP recovery."""
from contextlib import contextmanager
from dataclasses import dataclass
import os
from pathlib import Path
import threading
import time
from urllib.parse import urlsplit

import cv2
import numpy as np

from .config import number

_capture_lock = threading.Lock()


@dataclass(frozen=True)
class Frame:
    index: int
    ts: float
    image: np.ndarray | None
    ok: bool


def is_stream(source: str) -> bool:
    return urlsplit(source).scheme.lower() in {"rtsp", "rtsps"}


@contextmanager
def _quiet_native_errors():
    # FFmpeg/OpenCV may print credential-bearing URIs directly to fd 2.
    # Serialize our capture operations while suppressing native diagnostics.
    with _capture_lock:
        saved = os.dup(2)
        try:
            with open(os.devnull, "w") as sink:
                os.dup2(sink.fileno(), 2)
                yield
        finally:
            os.dup2(saved, 2)
            os.close(saved)


def _open_capture(source):
    with _quiet_native_errors():
        if is_stream(source):
            return cv2.VideoCapture(source, cv2.CAP_FFMPEG, [
                cv2.CAP_PROP_OPEN_TIMEOUT_MSEC, 5000,
                cv2.CAP_PROP_READ_TIMEOUT_MSEC, 5000,
            ])
        return cv2.VideoCapture(source)


def is_unusable(image, min_frame_brightness: float = 12.0) -> bool:
    number(min_frame_brightness, "min_frame_brightness", 0, 255)
    if image is None or not isinstance(image, np.ndarray) or image.size == 0:
        return True
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY) if image.ndim == 3 else image
    return not np.isfinite(gray).all() or float(gray.mean()) < min_frame_brightness


def iter_frames(source: str, process_fps: float, width: int):
    number(process_fps, "process_fps", positive=True)
    if isinstance(width, bool) or not isinstance(width, int) or width <= 0:
        raise ValueError("width must be a positive integer")
    stream = is_stream(source)
    if not stream and ("://" in source or not Path(source).is_file()):
        yield Frame(0, 0.0, None, False)
        return
    index, next_sample, delay = 0, None, 1
    while True:
        cap = None
        try:
            try:
                cap = _open_capture(source)
                opened = cap.isOpened()
            except cv2.error:
                opened = False
            if not opened:
                yield Frame(index, time.time() if stream else 0.0, None, False)
                if not stream:
                    return
            else:
                source_fps = cap.get(cv2.CAP_PROP_FPS)
                if not stream and (not np.isfinite(source_fps) or source_fps <= 0):
                    yield Frame(index, 0.0, None, False)
                    return
                while True:
                    try:
                        with _quiet_native_errors():
                            ok, image = cap.read()
                    except cv2.error:
                        ok, image = False, None
                    if not ok or image is None:
                        # File EOF is normal; a premature decode failure is observable.
                        count = cap.get(cv2.CAP_PROP_FRAME_COUNT)
                        if stream or index == 0 or (count > 0 and index < count):
                            yield Frame(index, time.time() if stream else index/source_fps, None, False)
                        if not stream:
                            return
                        break
                    ts = time.time() if stream else index/source_fps
                    sample_clock = time.monotonic() if stream else ts
                    if next_sample is None or sample_clock+1e-8 >= next_sample:
                        h, w = image.shape[:2]
                        resized = cv2.resize(image, (width, max(1, round(h*width/w)))) if w != width else image
                        yield Frame(index, ts, resized, True)
                        if next_sample is None:
                            next_sample = sample_clock
                        next_sample += 1/process_fps
                        if stream and next_sample < sample_clock:
                            next_sample = sample_clock+1/process_fps
                    index += 1
                    delay = 1
        finally:
            if cap is not None:
                cap.release()
        # Continue ticking the tracker/heartbeat during a long reconnect delay.
        # One-second chunks also keep shutdown responsive between attempts.
        remaining = delay
        while remaining > 0:
            interval = min(1, remaining)
            time.sleep(interval)
            remaining -= interval
            if remaining > 0:
                yield Frame(index, time.time(), None, False)
        delay = min(30, delay*2)
        next_sample = None
