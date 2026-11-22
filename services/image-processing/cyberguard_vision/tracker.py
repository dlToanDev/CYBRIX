"""Time-window hysteresis; unusable frames never mean an empty seat."""
from collections import deque
from dataclasses import dataclass
from typing import Literal

from .config import Thresholds, identifier, number


@dataclass(frozen=True)
class StateChange:
    seat_id: str
    occupancy: Literal["EMPTY", "OCCUPIED", "UNKNOWN"]
    confidence: float
    ts: float


class SeatStateTracker:
    def __init__(self, seat_ids: list[str], th: Thresholds, smoothing: bool = True):
        if not seat_ids or len(set(seat_ids)) != len(seat_ids):
            raise ValueError("seat_ids must be nonempty and unique")
        for seat in seat_ids:
            identifier(seat, "seat_id")
        self.th, self.smoothing = th, smoothing
        self._samples = {seat: deque() for seat in seat_ids}
        self._states = {seat: ("UNKNOWN", 0.0) for seat in seat_ids}
        self._last_ts = self._last_usable = self._started = None

    def snapshot(self, ts: float) -> list[StateChange]:
        return [StateChange(seat, state, confidence, ts) for seat, (state, confidence) in self._states.items()]

    def update(self, ts: float, detections: dict[str, float] | None) -> list[StateChange]:
        number(ts, "timestamp")
        if self._last_ts is not None and ts < self._last_ts:
            raise ValueError("timestamps must be nondecreasing")
        if detections is not None:
            if not isinstance(detections, dict) or set(detections)-self._states.keys():
                raise ValueError("detections contain an unconfigured seat")
            for value in detections.values():
                number(value, "detection confidence", 0, 1)
        self._last_ts = ts
        if self._started is None:
            self._started = ts
        reference = self._last_usable if self._last_usable is not None else self._started
        expired = ts-reference >= self.th.unknown_after_seconds
        changes = []
        for seat, history in self._samples.items():
            previous, confidence = self._states[seat]
            state = previous
            if expired:
                history.clear()
                state, confidence = "UNKNOWN", 0.0
            if detections is not None:
                present = seat in detections and detections[seat] >= self.th.person_conf
                history.append((ts, present, detections.get(seat, 0)))
                while history and history[0][0] < ts-self.th.window_seconds:
                    history.popleft()
                ratio = sum(item[1] for item in history)/len(history) if self.smoothing else float(present)
                if state in ("EMPTY", "UNKNOWN") and ratio >= self.th.occupied_ratio_on:
                    state = "OCCUPIED"
                elif state in ("OCCUPIED", "UNKNOWN") and ratio <= self.th.occupied_ratio_off:
                    state = "EMPTY"
                if state == "OCCUPIED":
                    confs = [item[2] for item in history if item[1]] if self.smoothing else [detections.get(seat, 0)]
                    confidence = sum(confs)/len(confs) if confs else 0.0
                elif state == "EMPTY":
                    confidence = 1-ratio
                else:
                    confidence = 0.0
            self._states[seat] = (state, confidence)
            if state != previous:
                changes.append(StateChange(seat, state, confidence, ts))
        if detections is not None:
            self._last_usable = ts
        return changes
