"""Person-only YOLO adapter and an explicitly simulated scripted detector."""
import json
from pathlib import Path
from typing import Protocol

from .config import number
from .roi import Box


class PersonDetector(Protocol):
    def detect(self, image) -> list[Box]: ...


class YoloPersonDetector:
    def __init__(self, model_path="yolov8n.pt", conf=.40, device="cpu"):
        number(conf, "person_conf", 0, 1)
        if not Path(model_path).is_file():
            raise ValueError("Local YOLO weights are required; download approved weights explicitly")
        try:
            from ultralytics import YOLO
            self.model = YOLO(model_path)
        except Exception:
            raise ValueError("YOLO is unavailable; install ultralytics and supply valid local weights") from None
        self.conf, self.device = conf, device

    def detect(self, image) -> list[Box]:
        try:
            results = self.model.predict(source=image, classes=[0], conf=self.conf, device=self.device, verbose=False)
            return [Box(*map(float, box.xyxy[0]), float(box.conf[0])) for result in results for box in result.boxes]
        except Exception:
            raise RuntimeError("Person detector inference failed") from None


class FakeDetector:
    """Keys are decoded source frame indexes; unspecified frames contain no people.

    Standalone detect() calls advance from zero. The runner sets the source index
    before each call so sampling and black frames do not shift the script.
    """
    def __init__(self, script: dict[int, list[Box]]):
        if any(type(k) is not int or k < 0 or not isinstance(v, list) or not all(isinstance(b, Box) for b in v) for k, v in script.items()):
            raise ValueError("Invalid simulated detector script")
        self.script, self.index = script, 0

    def set_frame_index(self, index):
        self.index = index

    def detect(self, image) -> list[Box]:
        boxes = self.script.get(self.index, [])
        self.index += 1
        return list(boxes)


def load_fake_detector(path) -> FakeDetector:
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
        if not isinstance(data, dict) or any(not k.isdecimal() for k in data):
            raise ValueError()
        script = {int(k): [Box(**b) if isinstance(b, dict) else Box(*b) for b in boxes] for k, boxes in data.items()}
        return FakeDetector(script)
    except (OSError, ValueError, TypeError, AttributeError):
        raise ValueError("Cannot load simulated detector script; expected frame-index to boxes mapping") from None
