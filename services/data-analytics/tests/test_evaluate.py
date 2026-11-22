import pandas as pd
import pytest
from cyberguard_analytics.evaluate import evaluate

def test_evaluate_precision_recall_calculation():
    # Labels with 3 anomaly scenarios: scen_1, scen_2, scen_3
    labels = pd.DataFrame([
        # Scenario 1 (Anomaly)
        {"event_id": "e1", "label": "anomaly", "scenario_id": "scen_1", "scenario_type": "brute_force_login"},
        {"event_id": "e2", "label": "anomaly", "scenario_id": "scen_1", "scenario_type": "brute_force_login"},
        # Scenario 2 (Anomaly)
        {"event_id": "e3", "label": "anomaly", "scenario_id": "scen_2", "scenario_type": "brute_force_login"},
        # Scenario 3 (Anomaly)
        {"event_id": "e4", "label": "anomaly", "scenario_id": "scen_3", "scenario_type": "brute_force_login"},
        # Normal event
        {"event_id": "e5", "label": "normal", "scenario_id": "norm_1", "scenario_type": "normal_traffic"},
    ])

    # Candidates:
    # 1. Matches scen_1 (TP)
    # 2. Matches scen_2 (TP)
    # 3. Matches e5 (FP)
    # scen_3 has no candidate -> FN = 1
    candidates = [
        {
            "rule_id": "failed_login_burst",
            "source_event_ids": ["e1", "e2"],
        },
        {
            "rule_id": "failed_login_burst",
            "source_event_ids": ["e3"],
        },
        {
            "rule_id": "failed_login_burst",
            "source_event_ids": ["e5"],
        },
    ]

    res = evaluate(candidates, labels)
    rule_res = res["per_rule"]["failed_login_burst"]
    assert rule_res["tp"] == 2
    assert rule_res["fp"] == 1
    assert rule_res["fn"] == 1
    assert pytest.approx(rule_res["precision"], 0.01) == 2 / 3
    assert pytest.approx(rule_res["recall"], 0.01) == 2 / 3
    assert pytest.approx(rule_res["f1"], 0.01) == 2 / 3

def test_evaluate_no_candidates():
    labels = pd.DataFrame([
        {"event_id": "e1", "label": "anomaly", "scenario_id": "scen_1", "scenario_type": "brute_force_login"},
    ])
    candidates = []
    res = evaluate(candidates, labels)
    rule_res = res["per_rule"]["failed_login_burst"]
    assert rule_res["tp"] == 0
    assert rule_res["fp"] == 0
    assert rule_res["fn"] == 1
    assert rule_res["precision"] is None
    assert rule_res["recall"] == 0.0
    assert rule_res["f1"] == 0.0
