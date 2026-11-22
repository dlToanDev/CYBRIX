import json
from pathlib import Path
import jsonschema
import pandas as pd
import pytest
from cyberguard_analytics.synthetic import generate

CONTRACT_SCHEMA_PATH = Path(__file__).resolve().parents[3] / "packages/shared-contracts/schemas/system-event.schema.json"

@pytest.fixture(scope="session")
def schema():
    with open(CONTRACT_SCHEMA_PATH, "r", encoding="utf-8") as f:
        return json.load(f)

def test_deterministic():
    ev1, lb1 = generate(seed=42, n_target=500)
    ev2, lb2 = generate(seed=42, n_target=500)
    pd.testing.assert_frame_equal(ev1, ev2)
    pd.testing.assert_frame_equal(lb1, lb2)

def test_length_bound():
    events, labels = generate(seed=42, n_target=500)
    assert 200 <= len(events) <= 1000
    assert len(events) == len(labels)

def test_occurred_at_format_and_ordering():
    events, _ = generate(seed=42, n_target=500)
    for ts in events["occurred_at"]:
        assert ts.endswith("Z"), f"Timestamp {ts} does not end with Z"
    
    # Check chronological ordering
    parsed = pd.to_datetime(events["occurred_at"])
    assert parsed.is_monotonic_increasing

def test_scenario_counts():
    _, labels = generate(seed=42, n_target=500)
    anomaly_labels = labels[labels["label"] == "anomaly"]
    expected_scenarios = [
        "brute_force_login",
        "access_denied_burst",
        "off_hours_price_change",
        "off_hours_role_change",
        "seat_occupied_no_session",
        "refund_repeat",
    ]
    for st in expected_scenarios:
        scen_ids = anomaly_labels[anomaly_labels["scenario_type"] == st]["scenario_id"].unique()
        assert len(scen_ids) >= 3, f"Scenario {st} appeared only {len(scen_ids)} times (< 3)"

def test_schema_valid(schema):
    events, _ = generate(seed=42, n_target=500)
    validator = jsonschema.Draft202012Validator(schema)
    records = events.to_dict(orient="records")
    for r in records:
        # metadata must be dict, None fields acceptable
        clean_record = {k: v for k, v in r.items() if not (isinstance(v, float) and pd.isna(v))}
        errors = list(validator.iter_errors(clean_record))
        assert not errors, f"Record failed schema validation: {errors[0].message} in {clean_record}"
