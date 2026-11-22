import pandas as pd
from cyberguard_analytics.features import build
from cyberguard_analytics.ingest import load_events

def test_features_build_empty():
    feats = build(pd.DataFrame())
    assert "login_fail_5m" in feats
    assert "actions_by_hour_local" in feats

def test_features_build_synthetic():
    events = load_events(["datasets/synthetic/events.jsonl"])
    feats = build(events)
    assert not feats["actions_by_hour_local"].empty
    assert "hour" in feats["actions_by_hour_local"].columns
    assert "count" in feats["actions_by_hour_local"].columns
    assert not feats["login_fail_5m"].empty
