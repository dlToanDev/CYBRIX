import pytest
import yaml

from cyberguard_vision.config import CameraConfig, SeatRoi, Thresholds, load_config


def test_config_defaults_and_load(tmp_path):
    path = tmp_path / "camera.yaml"
    path.write_text(yaml.safe_dump({"camera_id": "cam-a", "source": "demo.avi", "seats": [
        {"seat_id": "S-08", "polygon": [[0, 0], [1, 0], [1, 1], [0, 1]]}]}))
    config = load_config(path)
    assert config.process_fps == 5 and config.frame_width == 960
    assert config.thresholds == Thresholds()


@pytest.mark.parametrize("polygon", [
    [(0, 0), (1, 1)], [(0, 0), (1, 0), (2, 1)],
    [(0, 0), (.5, .5), (1, 1)], [(0, 0), (1, 1), (0, 1), (1, 0)],
    [(0, 0), (1, 0), (1, 0), (0, 1)], [(0, 0), (float("nan"), 0), (0, 1)],
    [(0, 0), (1, 0), (.5, 0), (.5, 1), (0, 1)],
])
def test_invalid_polygon(polygon):
    with pytest.raises(ValueError):
        SeatRoi("S-08", polygon)


def test_invalid_thresholds_and_duplicate_seats():
    with pytest.raises(ValueError):
        Thresholds(occupied_ratio_on=.2, occupied_ratio_off=.6)
    with pytest.raises(ValueError):
        Thresholds(window_seconds=float("nan"))
    seat = SeatRoi("S-08", [(0, 0), (1, 0), (0, 1)])
    with pytest.raises(ValueError):
        CameraConfig("cam-a", "demo.avi", seats=[seat, seat])


def test_errors_do_not_disclose_config_source(tmp_path):
    path = tmp_path / "bad.yaml"
    path.write_text('camera_id: "rtsp://user:secret@camera"\nsource: "rtsp://user:secret@camera"')
    with pytest.raises(ValueError) as exc:
        load_config(path)
    assert "secret" not in str(exc.value)
