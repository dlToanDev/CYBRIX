import json
from pathlib import Path
import pandas as pd
import pytest
from cyberguard_analytics.ingest import load_events
from cyberguard_analytics.rules import run_all, load_rules

RULES_PATH = Path(__file__).resolve().parents[3] / "packages/shared-contracts/rules.json"
PARITY_EVENTS_PATH = (
    Path(__file__).resolve().parents[3]
    / "packages/shared-contracts/fixtures/rules-parity/events.jsonl"
)
PARITY_EXPECTED_PATH = (
    Path(__file__).resolve().parents[3]
    / "packages/shared-contracts/fixtures/rules-parity/expected-candidates.json"
)

def test_rules_parity_with_shared_contracts_fixture():
    assert PARITY_EVENTS_PATH.exists()
    assert PARITY_EXPECTED_PATH.exists()
    assert RULES_PATH.exists()

    events_df = load_events([str(PARITY_EVENTS_PATH)])
    rules_cfg = load_rules(str(RULES_PATH))

    candidates = run_all(events_df, rules_cfg)

    with open(PARITY_EXPECTED_PATH, "r", encoding="utf-8") as f:
        expected = json.load(f)

    # Compare candidates irrespective of order
    assert len(candidates) == len(expected)

    def sort_key(c):
        return (c["rule_id"], c["group_key"], c["window_start"])

    sorted_actual = sorted(candidates, key=sort_key)
    sorted_expected = sorted(expected, key=sort_key)

    for act, exp in zip(sorted_actual, sorted_expected):
        assert act["rule_id"] == exp["rule_id"]
        assert act["rule_version"] == exp["rule_version"]
        assert act["group_key"] == exp["group_key"]
        assert act["window_start"] == exp["window_start"]
        assert act["window_end"] == exp["window_end"]
        assert act["source_event_ids"] == exp["source_event_ids"]
        assert act["score"] == exp["score"]
        assert act["severity"] == exp["severity"]
        assert act["summary"] == exp["summary"]
