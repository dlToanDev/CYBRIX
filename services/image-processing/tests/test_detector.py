import os
import sys
from types import SimpleNamespace

import numpy as np
import pytest

from cyberguard_vision.detector import FakeDetector, YoloPersonDetector, load_fake_detector
from cyberguard_vision.roi import Box


def test_fake_script_and_file(tmp_path):
    detector = FakeDetector({1: [Box(0, 0, 10, 10, .9)]})
    assert detector.detect(None) == []
    assert len(detector.detect(None)) == 1
    path = tmp_path / "fake.json"
    path.write_text('{"4": [[0, 0, 10, 10, 0.9]]}')
    detector = load_fake_detector(path)
    detector.set_frame_index(4)
    assert detector.detect(None)[0].conf == .9


def test_yolo_adapter_calls_person_class_only(tmp_path, monkeypatch):
    calls = []
    class Model:
        def predict(self, **kwargs):
            calls.append(kwargs)
            return [SimpleNamespace(boxes=[SimpleNamespace(xyxy=[[1, 2, 10, 20]], conf=[.8])])]
    weights = tmp_path / "local.pt"
    weights.write_bytes(b"test adapter only")
    monkeypatch.setitem(sys.modules, "ultralytics", SimpleNamespace(YOLO=lambda path: Model()))
    detector = YoloPersonDetector(str(weights))
    assert detector.detect(np.zeros((2, 2, 3), dtype=np.uint8)) == [Box(1, 2, 10, 20, .8)]
    assert calls[0]["classes"] == [0] and calls[0]["device"] == "cpu"


@pytest.mark.model
def test_real_model_opt_in():
    path = os.environ.get("CG_VISION_TEST_MODEL")
    if not path:
        pytest.skip("No local weights or real-model evaluation dataset supplied")
    pytest.importorskip("ultralytics")
    assert isinstance(YoloPersonDetector(path).detect(np.zeros((320, 320, 3), dtype=np.uint8)), list)
