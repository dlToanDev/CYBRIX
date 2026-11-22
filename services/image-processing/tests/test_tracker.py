import pytest
from cyberguard_vision.config import Thresholds
from cyberguard_vision.tracker import SeatStateTracker


def tracker(smoothing=True):
    return SeatStateTracker(["S-08"], Thresholds(), smoothing=smoothing)


def test_flicker_does_not_flip():
    t = tracker()
    t.update(0, {})
    changes = [c for i in range(1, 21) for c in t.update(i / 5, {"S-08": .9} if i % 2 == 0 else {})]
    assert changes == []


def test_sustained_presence_becomes_occupied():
    t = tracker()
    changes = [c for i in range(21) for c in t.update(i / 5, {"S-08": .9})]
    assert [c.occupancy for c in changes] == ["OCCUPIED"]
    assert changes[0].confidence == pytest.approx(.9)


def test_missing_frames_become_unknown_and_recover():
    t = tracker()
    t.update(0, {"S-08": .9})
    assert t.update(4.9, None) == []
    assert [c.occupancy for c in t.update(5.2, None)] == ["UNKNOWN"]
    assert t.update(6, None) == []
    assert [c.occupancy for c in t.update(6.2, {})] == ["EMPTY"]


def test_baseline_flips_and_low_confidence_is_absent():
    t = tracker(False)
    changes = [c for i in range(20) for c in t.update(i / 5, {"S-08": .9} if i % 2 else {})]
    assert len(changes) == 20
    assert t.update(4, {"S-08": .1})[0].occupancy == "EMPTY"


def test_initial_outage_and_bad_time():
    t = tracker()
    assert t.update(0, None) == []
    assert t.snapshot(5)[0].occupancy == "UNKNOWN"
    t.update(5, None)
    with pytest.raises(ValueError):
        t.update(4, {})
    with pytest.raises(ValueError):
        t.update(float("nan"), {})
