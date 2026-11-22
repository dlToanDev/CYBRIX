"""Simple polygons, foot-point assignment and exact polygon/rectangle IoU."""
from dataclasses import dataclass
import math
from typing import TYPE_CHECKING

import cv2
import numpy as np

if TYPE_CHECKING:
    from .config import SeatRoi

EPS = 1e-10


def _cross(a, b, c):
    return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])


def _on(a, b, p):
    return abs(_cross(a, b, p)) <= EPS and all(min(a[k], b[k])-EPS <= p[k] <= max(a[k], b[k])+EPS for k in (0, 1))


def _intersects(a, b, c, d):
    ab_c, ab_d, cd_a, cd_b = _cross(a, b, c), _cross(a, b, d), _cross(c, d, a), _cross(c, d, b)
    def opposite(x, y):
        return (x > EPS and y < -EPS) or (x < -EPS and y > EPS)
    return ((opposite(ab_c, ab_d) and opposite(cd_a, cd_b))
            or _on(a, b, c) or _on(a, b, d) or _on(c, d, a) or _on(c, d, b))


def _area(p):
    return abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(p, p[1:]+p[:1]))) / 2


def validate_polygon(polygon):
    if not isinstance(polygon, (list, tuple)) or len(polygon) < 3:
        raise ValueError("polygon must have at least three vertices")
    for point in polygon:
        if not isinstance(point, (list, tuple)) or len(point) != 2:
            raise ValueError("polygon vertices must be pairs")
        if any(isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) or not 0 <= v <= 1 for v in point):
            raise ValueError("polygon coordinates must be finite and normalized to [0,1]")
    p = [tuple(v) for v in polygon]
    if len(set(p)) != len(p) or _area(p) <= EPS:
        raise ValueError("polygon is degenerate or contains duplicate vertices")
    n = len(p)
    for i in range(n):
        # Reject adjacent edges doubling back on each other.
        if _on(p[i-1], p[i], p[(i+1) % n]) or _on(p[i], p[(i+1) % n], p[i-1]):
            raise ValueError("polygon has overlapping edges")
        for j in range(i+1, n):
            if j == i+1 or (i == 0 and j == n-1):
                continue
            if _intersects(p[i], p[(i+1) % n], p[j], p[(j+1) % n]):
                raise ValueError("polygon self-intersects")


@dataclass(frozen=True)
class Box:
    x1: float
    y1: float
    x2: float
    y2: float
    conf: float

    def __post_init__(self):
        if any(isinstance(v, bool) or not isinstance(v, (int, float)) or not math.isfinite(v) for v in (self.x1, self.y1, self.x2, self.y2, self.conf)):
            raise ValueError("Box must contain finite numbers")
        if self.x2 <= self.x1 or self.y2 <= self.y1 or not 0 <= self.conf <= 1:
            raise ValueError("Box has invalid dimensions or confidence")


def _intersection_area(polygon, box):
    p = polygon
    for axis, boundary, above in [(0, box.x1, True), (0, box.x2, False), (1, box.y1, True), (1, box.y2, False)]:
        clipped = []
        if not p:
            return 0.0
        for a, b in zip(p, p[1:]+p[:1]):
            a_in = a[axis] >= boundary if above else a[axis] <= boundary
            b_in = b[axis] >= boundary if above else b[axis] <= boundary
            if a_in != b_in:
                t = (boundary-a[axis])/(b[axis]-a[axis])
                clipped.append(tuple(a[k]+t*(b[k]-a[k]) for k in (0, 1)))
            if b_in:
                clipped.append(b)
        p = clipped
    return _area(p) if len(p) >= 3 else 0.0


def assign_people_to_seats(boxes: list[Box], rois: list["SeatRoi"], frame_w: int, frame_h: int) -> dict[str, float]:
    if frame_w <= 0 or frame_h <= 0:
        raise ValueError("frame dimensions must be positive")
    polygons = [(r.seat_id, [(x*frame_w, y*frame_h) for x, y in r.polygon]) for r in rois]
    assigned = {}
    for box in boxes:
        point = ((box.x1+box.x2)/2, box.y2)
        candidates = []
        for seat_id, polygon in polygons:
            if cv2.pointPolygonTest(np.array(polygon, dtype=np.float32), point, False) >= 0:
                intersection = _intersection_area(polygon, box)
                union = _area(polygon)+(box.x2-box.x1)*(box.y2-box.y1)-intersection
                candidates.append((intersection / union if union else 0, seat_id))
        if candidates:
            # Stable tie break independent of YAML ordering.
            _, seat_id = min(candidates, key=lambda c: (-c[0], c[1]))
            assigned[seat_id] = max(assigned.get(seat_id, 0), box.conf)
    return assigned
