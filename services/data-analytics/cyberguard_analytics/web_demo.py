"""Export a reproducible, identity-free synthetic experiment for the web dashboard.

Run from the repository root with the analytics package and its ``ml`` extra:
    python -m cyberguard_analytics.web_demo
Only SIMULATED input is accepted. This command never publishes to the API.
"""

import argparse
from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path

import pandas as pd
from sklearn.metrics import confusion_matrix, precision_recall_fscore_support

from cyberguard_analytics.evaluate import evaluate
from cyberguard_analytics.ingest import load_events
from cyberguard_analytics.ml import extract_event_features, fit_isolation_forest
from cyberguard_analytics.rules import group_value, load_rules, run_all


ROOT = Path(__file__).resolve().parents[3]


def export_experiment(events_path: Path, labels_path: Path, output: Path) -> dict:
    raw = [json.loads(line) for line in events_path.read_text().splitlines() if line.strip()]
    if not raw or any(event.get("source") != "SIMULATED" for event in raw):
        raise ValueError("Web experiments accept only non-empty SIMULATED datasets")

    events = load_events([events_path])
    labels = pd.read_csv(labels_path, keep_default_na=False)
    if labels["event_id"].duplicated().any() or set(events["event_id"]) != set(labels["event_id"]):
        raise ValueError("Every exported event must have exactly one ground-truth label")

    aligned = labels.set_index("event_id").loc[events["event_id"]]
    config = load_rules()
    evaluated = evaluate(run_all(events, config), labels)
    features = extract_event_features(events)
    _, predictions, _ = fit_isolation_forest(features, contamination=0.06, random_state=42)
    truth = (aligned["label"] == "anomaly").astype(int).to_numpy()
    predicted = (predictions == -1).astype(int)
    precision, recall, f1, _ = precision_recall_fscore_support(
        truth, predicted, average="binary", zero_division=0
    )

    records = []
    lookup = labels.set_index("event_id").to_dict(orient="index")
    for event in events.to_dict(orient="records"):
        label = lookup[event["event_id"]]
        row = {
            "id": event["event_id"],
            "at": event["occurred_at"].strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z",
            "type": event["event_type"],
            "severity": event["severity"],
            "label": label["label"],
            "scenario": label["scenario_id"],
            "scenarioType": label["scenario_type"],
        }
        if event["event_type"] == "AUTH_LOGIN_FAILED":
            raw_group = "|".join(group_value(event, key) for key in config["failed_login_burst"]["group_by"])
            row["group"] = hashlib.sha256(raw_group.encode()).hexdigest()[:20]
        records.append(row)

    payload = {
        "schemaVersion": 1,
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "source": "SIMULATED",
        "datasetHash": hashlib.sha256(events_path.read_bytes()).hexdigest(),
        "timezone": "Asia/Ho_Chi_Minh",
        "events": records,
        "rules": config,
        "baseline": {"unit": "scenario", "overall": evaluated["overall"], "perRule": evaluated["per_rule"]},
        "isolationForest": {
            "unit": "event",
            "evaluation": "in_sample",
            "matrix": confusion_matrix(truth, predicted, labels=[0, 1]).tolist(),
            "precision": float(precision),
            "recall": float(recall),
            "f1": float(f1),
            "features": list(features.columns),
            "trees": 100,
            "contamination": 0.06,
            "randomState": 42,
        },
    }
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = output.with_suffix(output.suffix + ".tmp")
    temporary.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n")
    temporary.replace(output)
    return payload


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--events", type=Path, default=ROOT / "datasets/synthetic/events.jsonl")
    parser.add_argument("--labels", type=Path, default=ROOT / "datasets/synthetic/labels.csv")
    parser.add_argument("--output", type=Path, default=ROOT / "apps/web/public/analytics/experiment.json")
    args = parser.parse_args()
    result = export_experiment(args.events, args.labels, args.output)
    print(f"Exported {len(result['events'])} SIMULATED events and evaluated results to {args.output}")


if __name__ == "__main__":
    main()
