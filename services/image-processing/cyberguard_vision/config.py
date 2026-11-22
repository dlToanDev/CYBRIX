"""Validated camera settings. Errors deliberately omit configuration values."""
from dataclasses import dataclass, field
from pathlib import Path
import math
import re

import yaml


def number(value, name, low=0, high=math.inf, *, positive=False):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        raise ValueError(f"{name} must be a finite number")
    if value < low or value > high or (positive and value <= 0):
        raise ValueError(f"{name} is outside its allowed range")
    return value


def identifier(value, name):
    pattern = r"[a-z0-9-]{2,32}" if name == "camera_id" else r"[A-Za-z0-9-]{2,16}"
    if not isinstance(value, str) or not re.fullmatch(pattern, value):
        raise ValueError(f"Invalid {name}")
    return value


@dataclass(frozen=True)
class Thresholds:
    person_conf: float = .40
    occupied_ratio_on: float = .6
    occupied_ratio_off: float = .2
    window_seconds: float = 4.0
    unknown_after_seconds: float = 5.0
    min_frame_brightness: float = 12.0

    def __post_init__(self):
        for name in ("person_conf", "occupied_ratio_on", "occupied_ratio_off"):
            number(getattr(self, name), name, 0, 1)
        if not 0 <= self.occupied_ratio_off < self.occupied_ratio_on <= 1:
            raise ValueError("occupied_ratio_off must be below occupied_ratio_on")
        for name in ("window_seconds", "unknown_after_seconds"):
            number(getattr(self, name), name, positive=True)
        number(self.min_frame_brightness, "min_frame_brightness", 0, 255)


@dataclass(frozen=True)
class SeatRoi:
    seat_id: str
    polygon: list[tuple[float, float]]

    def __post_init__(self):
        from .roi import validate_polygon
        identifier(self.seat_id, "seat_id")
        validate_polygon(self.polygon)
        object.__setattr__(self, "polygon", [tuple(map(float, p)) for p in self.polygon])


@dataclass(frozen=True)
class CameraConfig:
    camera_id: str
    source: str
    process_fps: float = 5
    frame_width: int = 960
    seats: list[SeatRoi] = field(default_factory=list)
    thresholds: Thresholds = field(default_factory=Thresholds)

    def __post_init__(self):
        identifier(self.camera_id, "camera_id")
        if not isinstance(self.source, str) or not self.source.strip():
            raise ValueError("source must be a nonempty string")
        number(self.process_fps, "process_fps", positive=True)
        if isinstance(self.frame_width, bool) or not isinstance(self.frame_width, int) or self.frame_width <= 0:
            raise ValueError("frame_width must be a positive integer")
        if not isinstance(self.seats, list) or not self.seats or not all(isinstance(s, SeatRoi) for s in self.seats):
            raise ValueError("seats must contain at least one SeatRoi")
        if len({s.seat_id for s in self.seats}) != len(self.seats):
            raise ValueError("seat_id values must be unique")
        if not isinstance(self.thresholds, Thresholds):
            raise ValueError("thresholds must be Thresholds")


def load_config(path: str | Path) -> CameraConfig:
    try:
        data = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
        if not isinstance(data, dict):
            raise ValueError("Camera config must be a mapping")
        data = dict(data)
        data["seats"] = [SeatRoi(**s) for s in data.get("seats", [])]
        data["thresholds"] = Thresholds(**data.get("thresholds", {}))
        return CameraConfig(**data)
    except (OSError, yaml.YAMLError, TypeError, KeyError, AttributeError) as exc:
        raise ValueError("Cannot load camera config; check file, fields and YAML types") from None
