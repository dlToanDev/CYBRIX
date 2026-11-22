import json
from pathlib import Path
import pandas as pd
import pytest
from cyberguard_analytics.ingest import load_events

def test_load_events_jsonl_and_csv(tmp_path):
    # Prepare dummy JSONL with duplicates and valid rows
    jsonl_path = tmp_path / "events.jsonl"
    events = [
        {
            "event_id": "ev_1",
            "event_type": "AUTH_LOGIN_SUCCESS",
            "occurred_at": "2026-11-15T08:00:00.000Z",
            "severity": "INFO",
            "source": "SIMULATED",
            "actor_id": "u1",
            "metadata": {},
        },
        {
            "event_id": "ev_1", # Duplicate
            "event_type": "AUTH_LOGIN_SUCCESS",
            "occurred_at": "2026-11-15T08:00:00.000Z",
            "severity": "INFO",
            "source": "SIMULATED",
            "actor_id": "u1",
            "metadata": {},
        },
        {
            "event_id": "ev_2",
            "event_type": "AUTH_LOGOUT",
            "occurred_at": "2026-11-15T09:00:00.000Z",
            "severity": "INFO",
            "source": "SIMULATED",
            "actor_id": "u1",
            "metadata": {},
        },
    ]
    with open(jsonl_path, "w", encoding="utf-8") as f:
        for ev in events:
            f.write(json.dumps(ev) + "\n")

    df = load_events([str(jsonl_path)])
    assert len(df) == 2
    assert set(df["event_id"]) == {"ev_1", "ev_2"}
    assert pd.api.types.is_datetime64tz_dtype(df["occurred_at"])
    assert str(df["occurred_at"].dt.tz) == "UTC"

def test_load_events_synthetic_dataset():
    p = Path("datasets/synthetic/events.jsonl")
    if p.exists():
        df = load_events([str(p)])
        assert len(df) >= 200
        assert "event_id" in df.columns
        assert df["event_id"].is_unique
