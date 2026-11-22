import json
from pathlib import Path
import pandas as pd
import pytest
from cyberguard_analytics.quality import quality_report

def test_quality_report_detects_issues(tmp_path):
    raw_records = [
        # Normal
        {
            "event_id": "e1",
            "event_type": "AUTH_LOGIN_SUCCESS",
            "occurred_at": "2026-11-15T08:00:00.000Z",
            "severity": "INFO",
            "source": "SIMULATED",
            "actor_id": "u1",
            "metadata": {},
        },
        # Duplicate e1
        {
            "event_id": "e1",
            "event_type": "AUTH_LOGIN_SUCCESS",
            "occurred_at": "2026-11-15T08:00:00.000Z",
            "severity": "INFO",
            "source": "SIMULATED",
            "actor_id": "u1",
            "metadata": {},
        },
        # Invalid timestamp
        {
            "event_id": "e2",
            "event_type": "SESSION_STARTED",
            "occurred_at": "not-a-timestamp",
            "severity": "INFO",
            "source": "SIMULATED",
            "actor_id": "u2",
            "metadata": {},
        },
        # Unknown event type
        {
            "event_id": "e3",
            "event_type": "COMPLETELY_UNKNOWN_EVENT",
            "occurred_at": "2026-11-15T09:00:00.000Z",
            "severity": "INFO",
            "source": "SIMULATED",
            "actor_id": None,
            "metadata": {},
        },
    ]

    report, clean_df = quality_report(raw_records)

    assert report["rows"] == 2 # e1 and e3 (e1 deduped, e2 invalid timestamp dropped)
    assert report["duplicates_removed"] == 1
    assert report["invalid_timestamps"] == 1
    assert report["unknown_event_types"] == 1
    assert report["events_by_source"]["SIMULATED"] >= 2
    assert "time_range" in report
    assert report["time_range"]["min"] == "2026-11-15T08:00:00.000Z"
