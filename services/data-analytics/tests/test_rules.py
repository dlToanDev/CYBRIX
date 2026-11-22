import json
from pathlib import Path
import pandas as pd
import pytest
from cyberguard_analytics.rules import (
    load_rules,
    run_all,
    detect_failed_login,
    detect_access_denied,
    detect_off_hours,
    detect_seat_mismatch,
    detect_refund_repeat,
)

RULES_PATH = Path(__file__).resolve().parents[3] / "packages/shared-contracts/rules.json"

@pytest.fixture
def cfg():
    return load_rules(str(RULES_PATH))

def test_failed_login_threshold_and_cooldown(cfg):
    events = [
        {
            "event_id": f"f_{i}",
            "event_type": "AUTH_LOGIN_FAILED",
            "occurred_at": f"2026-11-15T08:0{i}:00.000Z",
            "actor_id": "bad_actor",
            "metadata": {"ip": "1.2.3.4", "username": "bad_actor"},
            "source": "SIMULATED",
        }
        for i in range(5)
    ]
    # 5 failures in 4 min -> triggers candidate
    res = detect_failed_login(events, cfg["failed_login_burst"])
    assert len(res) == 1
    assert res[0]["rule_id"] == "failed_login_burst"
    assert res[0]["group_key"] == "bad_actor|1.2.3.4"
    assert len(res[0]["source_event_ids"]) == 5

    # 4 failures -> no candidate
    assert len(detect_failed_login(events[:4], cfg["failed_login_burst"])) == 0

def test_access_denied_burst(cfg):
    events = [
        {
            "event_id": f"ad_{i}",
            "event_type": "ACCESS_DENIED",
            "occurred_at": f"2026-11-15T08:00:{i*15:02d}.000Z",
            "actor_id": "hacker",
            "metadata": {},
            "source": "SIMULATED",
        }
        for i in range(3)
    ]
    res = detect_access_denied(events, cfg["access_denied_burst"])
    assert len(res) == 1
    assert res[0]["group_key"] == "hacker"

def test_off_hours_detection(cfg):
    # 17:00 UTC = 00:00 VN (Night, off-hours)
    # 05:00 UTC = 12:00 VN (Noon, business hours)
    events = [
        {
            "event_id": "e_night",
            "event_type": "PRICE_CHANGED",
            "occurred_at": "2026-11-15T17:00:00.000Z",
            "actor_id": "admin",
            "metadata": {},
            "source": "SIMULATED",
        },
        {
            "event_id": "e_day",
            "event_type": "PRICE_CHANGED",
            "occurred_at": "2026-11-15T05:00:00.000Z",
            "actor_id": "admin",
            "metadata": {},
            "source": "SIMULATED",
        },
    ]
    res = detect_off_hours(events, cfg["off_hours_sensitive_change"])
    assert len(res) == 1
    assert res[0]["source_event_ids"] == ["e_night"]
