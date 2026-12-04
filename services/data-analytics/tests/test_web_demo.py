import json
from pathlib import Path

import pytest

from cyberguard_analytics.web_demo import export_experiment


ROOT = Path(__file__).resolve().parents[3]


def test_export_matches_synthetic_evaluation_without_exporting_identities(tmp_path):
    output = tmp_path / "experiment.json"
    result = export_experiment(
        ROOT / "datasets/synthetic/events.jsonl",
        ROOT / "datasets/synthetic/labels.csv",
        output,
    )
    assert len(result["events"]) == 1000
    assert result["baseline"]["overall"]["tp"] == 23
    assert result["baseline"]["overall"]["fp"] == 1
    assert result["baseline"]["overall"]["fn"] == 0
    assert sum(map(sum, result["isolationForest"]["matrix"])) == 1000
    assert json.loads(output.read_text()) == result
    for event in result["events"]:
        assert not {"actor_id", "username", "ip", "metadata"} & event.keys()
    text = output.read_text()
    assert "192.0.2.10" not in text
    assert "demo-user" not in text


def test_export_rejects_non_simulated_input_before_creating_public_file(tmp_path):
    events = tmp_path / "events.jsonl"
    events.write_text(json.dumps({"event_id": "private", "source": "API"}) + "\n")
    output = tmp_path / "public.json"
    with pytest.raises(ValueError, match="SIMULATED"):
        export_experiment(events, tmp_path / "labels.csv", output)
    assert not output.exists()
