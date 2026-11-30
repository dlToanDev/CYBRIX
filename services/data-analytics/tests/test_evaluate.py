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


# ---- Scenario-level regression tests -------------------------------------------------

def _bf(eid, scen, label="anomaly", stype="brute_force_login"):
    return {"event_id": eid, "label": label, "scenario_id": scen, "scenario_type": stype}


SCENARIO_LABELS = pd.DataFrame([
    _bf("a1", "s1"), _bf("a2", "s1"), _bf("a3", "s1"),
    _bf("b1", "s2"), _bf("b2", "s2"),
    _bf("c1", "s3"),
    _bf("n1", "bg", label="normal", stype="normal_traffic"),
    _bf("d1", "deny_1", stype="access_denied_burst"),
])


def _fl(*eids):
    return {"rule_id": "failed_login_burst", "source_event_ids": list(eids)}


def test_multiple_candidates_same_scenario_count_one_tp_and_duplicates():
    cands = [_fl("a1", "a2"), _fl("a2", "a3"), _fl("a3")]
    r = evaluate(cands, SCENARIO_LABELS)["per_rule"]["failed_login_burst"]
    assert (r["tp"], r["fp"], r["fn"]) == (1, 0, 2)
    assert r["duplicate_detections"] == 2
    assert r["candidates"] == 3
    assert r["precision"] == 1.0
    assert r["recall"] == pytest.approx(1 / 3)
    assert r["f1"] == pytest.approx(0.5)


def test_multiple_scenarios_detected_and_one_missed():
    cands = [_fl("a1"), _fl("b2")]
    r = evaluate(cands, SCENARIO_LABELS)["per_rule"]["failed_login_burst"]
    assert (r["tp"], r["fp"], r["fn"]) == (2, 0, 1)
    assert r["scenarios"] == 3
    assert r["duplicate_detections"] == 0


def test_false_positive_for_normal_unknown_and_wrong_type_events():
    cands = [_fl("n1"), _fl("unknown_evt"), _fl("d1"), _fl()]
    res = evaluate(cands, SCENARIO_LABELS)
    r = res["per_rule"]["failed_login_burst"]
    assert (r["tp"], r["fp"], r["fn"]) == (0, 4, 3)
    assert r["precision"] == 0.0
    assert r["f1"] == 0.0
    assert len(res["false_positive_examples"]) == 4
    # Wrong-type anomaly does not credit the other rule's scenario either.
    assert res["per_rule"]["access_denied_burst"]["tp"] == 0
    assert res["per_rule"]["access_denied_burst"]["fn"] == 1


def test_no_candidates_keeps_precision_none_everywhere():
    res = evaluate([], SCENARIO_LABELS)
    for r in res["per_rule"].values():
        assert r["precision"] is None
        assert r["fp"] == 0
        assert r["f1"] == 0.0
    assert res["overall"]["precision"] is None
    assert res["overall"]["fn"] == 4  # s1, s2, s3, deny_1


def test_candidate_spanning_multiple_scenarios_credits_each_once():
    cands = [_fl("a1", "b1", "n1"), _fl("b2")]
    r = evaluate(cands, SCENARIO_LABELS)["per_rule"]["failed_login_burst"]
    assert (r["tp"], r["fp"], r["fn"]) == (2, 0, 1)
    assert r["multi_scenario_candidates"] == 1
    assert r["duplicate_detections"] == 1  # s2 hit twice


def test_order_of_candidates_and_source_event_ids_is_irrelevant():
    import itertools
    import random

    base = [_fl("n1", "a1", "b1"), _fl("a3", "a2"), _fl("n1"), _fl("c1", "d1")]
    expected = evaluate(base, SCENARIO_LABELS)
    rng = random.Random(7)
    for perm in itertools.permutations(base):
        shuffled = [
            {**c, "source_event_ids": rng.sample(c["source_event_ids"], len(c["source_event_ids"]))}
            for c in perm
        ]
        got = evaluate(shuffled, SCENARIO_LABELS)
        assert got["per_rule"] == expected["per_rule"]
        assert got["overall"] == expected["overall"]
    r = expected["per_rule"]["failed_login_burst"]
    assert (r["tp"], r["fp"], r["fn"]) == (3, 1, 0)


def test_overall_aggregates_corrected_counters():
    cands = [
        _fl("a1"), _fl("a2"), _fl("n1"),
        {"rule_id": "access_denied_burst", "source_event_ids": ["d1"]},
        {"rule_id": "access_denied_burst", "source_event_ids": ["d1"]},
    ]
    o = evaluate(cands, SCENARIO_LABELS)["overall"]
    assert (o["tp"], o["fp"], o["fn"]) == (2, 1, 2)
    assert o["duplicate_detections"] == 2
    assert o["candidates"] == 5
    assert o["precision"] == pytest.approx(2 / 3)
    assert o["recall"] == pytest.approx(0.5)
    assert o["f1"] == pytest.approx(2 * (2 / 3 * 0.5) / (2 / 3 + 0.5))


# ---- Ca bắt buộc (a)–(d) theo đặc tả --------------------------------------------------

def test_case_a_one_scenario_two_candidates():
    labels = pd.DataFrame([_bf("x1", "only"), _bf("x2", "only")])
    r = evaluate([_fl("x1"), _fl("x2", "x1")], labels)["per_rule"]["failed_login_burst"]
    assert (r["tp"], r["fp"], r["fn"]) == (1, 0, 0)
    assert r["duplicate_detections"] == 1
    assert (r["precision"], r["recall"], r["f1"]) == (1.0, 1.0, 1.0)


def test_case_c_scenarios_without_candidates():
    r = evaluate([], SCENARIO_LABELS)["per_rule"]["failed_login_burst"]
    assert (r["tp"], r["fp"], r["fn"]) == (0, 0, 3)  # s1, s2, s3
    assert r["precision"] is None
    assert r["recall"] == 0.0
