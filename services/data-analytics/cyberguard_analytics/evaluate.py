"""Scenario-level evaluation of rule candidates against ground-truth labels.

Evaluation unit (per rule)
--------------------------
* A *target scenario* of a rule is a ground-truth ``scenario_id`` whose events are
  labelled ``anomaly`` and whose ``scenario_type`` belongs to the rule
  (``RULE_TO_SCENARIO_TYPES``).
* For every candidate we compute ``matched(c)`` = the **set** of target scenario ids
  referenced by any of its ``source_event_ids``. Because it is a set, the result
  never depends on the order of ``source_event_ids`` or of the candidates.
* ``TP`` = number of distinct target scenarios covered by at least one candidate
  (each scenario contributes at most 1 TP to its rule).
* ``FN`` = number of target scenarios covered by no candidate.
* ``FP`` = number of candidates with ``matched(c) == ∅`` (only normal events,
  unknown events, or anomalies of another rule's scenario type).
* A candidate whose events span several target scenarios credits **every** one of
  those scenarios (it is a single alert that genuinely contains evidence of each).
  It is reported in ``multi_scenario_candidates`` so the merge can be reviewed.
* Extra candidates hitting an already-covered scenario are *duplicates*: they add
  neither TP nor FP. ``duplicate_detections`` = Σ_scenario max(0, hits − 1),
  which measures alert noise independently of TP/FP.

Precision = TP / (TP + FP) and stays ``None`` when the rule emitted no candidate
(nothing predicted). Note TP counts scenarios while FP counts candidates; a
duplicate candidate is therefore excluded from both sides of the ratio.
"""

from typing import Any

import pandas as pd

RULE_TO_SCENARIO_TYPES = {
    "failed_login_burst": {"brute_force_login"},
    "access_denied_burst": {"access_denied_burst"},
    "off_hours_sensitive_change": {"off_hours_price_change", "off_hours_role_change"},
    "seat_session_mismatch": {"seat_occupied_no_session"},
    "refund_repeat": {"refund_repeat"},
}


def _metrics(tp: int, fp: int, fn: int) -> dict[str, float | None]:
    prec: float | None = float(tp) / (tp + fp) if (tp + fp) > 0 else None
    rec: float = float(tp) / (tp + fn) if (tp + fn) > 0 else 0.0
    f1: float = 0.0
    if prec is not None and (prec + rec) > 0:
        f1 = 2 * (prec * rec) / (prec + rec)
    return {"precision": prec, "recall": rec, "f1": f1}


def evaluate(
    candidates: list[dict[str, Any]],
    labels: pd.DataFrame | list[dict[str, Any]],
) -> dict[str, Any]:
    """Evaluate detected anomaly candidates against ground-truth labels.

    Returns per-rule and overall TP/FP/FN, precision/recall/F1 computed at
    scenario level (see module docstring), plus duplicate/multi-scenario counters.
    """
    df_labels = pd.DataFrame(labels) if isinstance(labels, list) else labels

    label_lookup: dict[str, dict[str, Any]] = {}
    if not df_labels.empty:
        label_lookup = df_labels.set_index("event_id").to_dict(orient="index")

    per_rule: dict[str, dict[str, Any]] = {}
    false_positives: list[dict[str, Any]] = []
    totals = {"tp": 0, "fp": 0, "fn": 0, "duplicate_detections": 0, "candidates": 0}

    all_rule_ids = list(RULE_TO_SCENARIO_TYPES.keys())
    for c in candidates:
        r_id = c.get("rule_id")
        if r_id and r_id not in all_rule_ids:
            all_rule_ids.append(r_id)

    for rule_id in all_rule_ids:
        scenario_types = RULE_TO_SCENARIO_TYPES.get(rule_id, {rule_id})

        if df_labels.empty:
            target_scenarios: set[str] = set()
        else:
            rule_anomalies = df_labels[
                (df_labels["label"] == "anomaly") & (df_labels["scenario_type"].isin(scenario_types))
            ]
            target_scenarios = {str(s) for s in rule_anomalies["scenario_id"].unique()}

        hits: dict[str, int] = {}
        fp = 0
        multi = 0
        rule_candidates = [c for c in candidates if c.get("rule_id") == rule_id]

        for cand in rule_candidates:
            matched: set[str] = set()
            for eid in cand.get("source_event_ids") or []:
                meta = label_lookup.get(eid)
                if (
                    meta
                    and meta.get("label") == "anomaly"
                    and meta.get("scenario_type") in scenario_types
                ):
                    matched.add(str(meta.get("scenario_id")))
            if not matched:
                fp += 1
                false_positives.append(cand)
                continue
            if len(matched) > 1:
                multi += 1
            for scen in matched:
                hits[scen] = hits.get(scen, 0) + 1

        detected = set(hits)
        tp = len(detected)
        fn = len(target_scenarios - detected)
        duplicates = sum(n - 1 for n in hits.values())

        per_rule[rule_id] = {
            "tp": tp,
            "fp": fp,
            "fn": fn,
            **_metrics(tp, fp, fn),
            "scenarios": len(target_scenarios),
            "candidates": len(rule_candidates),
            "duplicate_detections": duplicates,
            "multi_scenario_candidates": multi,
        }
        totals["tp"] += tp
        totals["fp"] += fp
        totals["fn"] += fn
        totals["duplicate_detections"] += duplicates
        totals["candidates"] += len(rule_candidates)

    return {
        "per_rule": per_rule,
        "overall": {
            "tp": totals["tp"],
            "fp": totals["fp"],
            "fn": totals["fn"],
            **_metrics(totals["tp"], totals["fp"], totals["fn"]),
            "candidates": totals["candidates"],
            "duplicate_detections": totals["duplicate_detections"],
        },
        "false_positive_examples": false_positives,
    }
