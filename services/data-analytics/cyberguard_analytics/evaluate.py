from typing import Any, Optional, Union
import pandas as pd

RULE_TO_SCENARIO_TYPES = {
    "failed_login_burst": {"brute_force_login"},
    "access_denied_burst": {"access_denied_burst"},
    "off_hours_sensitive_change": {"off_hours_price_change", "off_hours_role_change"},
    "seat_session_mismatch": {"seat_occupied_no_session"},
    "refund_repeat": {"refund_repeat"},
}

def evaluate(
    candidates: list[dict[str, Any]],
    labels: Union[pd.DataFrame, list[dict[str, Any]]],
) -> dict[str, Any]:
    """
    Evaluate detected anomaly candidates against ground-truth labels.
    Computes TP, FP, FN, Precision, Recall, F1 per rule and overall.
    """
    if isinstance(labels, list):
        df_labels = pd.DataFrame(labels)
    else:
        df_labels = labels

    label_lookup = df_labels.set_index("event_id").to_dict(orient="index")

    per_rule: dict[str, dict[str, Any]] = {}
    false_positives: list[dict[str, Any]] = []

    total_tp = 0
    total_fp = 0
    total_fn = 0

    all_rule_ids = list(RULE_TO_SCENARIO_TYPES.keys())
    # Also include any rule_id present in candidates
    for c in candidates:
        r_id = c.get("rule_id")
        if r_id and r_id not in all_rule_ids:
            all_rule_ids.append(r_id)

    for rule_id in all_rule_ids:
        matched_scenario_types = RULE_TO_SCENARIO_TYPES.get(rule_id, {rule_id})
        
        # Ground-truth anomaly scenarios for this rule
        rule_anomalies = df_labels[
            (df_labels["label"] == "anomaly")
            & (df_labels["scenario_type"].isin(matched_scenario_types))
        ]
        target_scenario_ids = set(rule_anomalies["scenario_id"].unique())
        detected_scenarios = set()

        tp = 0
        fp = 0

        rule_candidates = [c for c in candidates if c.get("rule_id") == rule_id]

        for cand in rule_candidates:
            source_eids = cand.get("source_event_ids", [])
            matched_scen = None
            for eid in source_eids:
                meta = label_lookup.get(eid)
                if (
                    meta
                    and meta.get("label") == "anomaly"
                    and meta.get("scenario_type") in matched_scenario_types
                ):
                    matched_scen = meta.get("scenario_id")
                    break

            if matched_scen:
                # Credit TP (count detection)
                tp += 1
                detected_scenarios.add(matched_scen)
            else:
                fp += 1
                false_positives.append(cand)

        fn = len(target_scenario_ids - detected_scenarios)

        prec: Optional[float] = None
        if (tp + fp) > 0:
            prec = float(tp) / (tp + fp)

        rec: float = 0.0
        if (tp + fn) > 0:
            rec = float(tp) / (tp + fn)

        f1: float = 0.0
        if prec is not None and (prec + rec) > 0:
            f1 = 2 * (prec * rec) / (prec + rec)

        per_rule[rule_id] = {
            "tp": tp,
            "fp": fp,
            "fn": fn,
            "precision": prec,
            "recall": rec,
            "f1": f1,
        }
        total_tp += tp
        total_fp += fp
        total_fn += fn

    overall_prec: Optional[float] = None
    if (total_tp + total_fp) > 0:
        overall_prec = float(total_tp) / (total_tp + total_fp)

    overall_rec: float = 0.0
    if (total_tp + total_fn) > 0:
        overall_rec = float(total_tp) / (total_tp + total_fn)

    overall_f1: float = 0.0
    if overall_prec is not None and (overall_prec + overall_rec) > 0:
        overall_f1 = 2 * (overall_prec * overall_rec) / (overall_prec + overall_rec)

    return {
        "per_rule": per_rule,
        "overall": {
            "tp": total_tp,
            "fp": total_fp,
            "fn": total_fn,
            "precision": overall_prec,
            "recall": overall_rec,
            "f1": overall_f1,
        },
        "false_positive_examples": false_positives,
    }
