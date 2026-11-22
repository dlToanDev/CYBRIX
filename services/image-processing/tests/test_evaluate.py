import csv
import json

import pytest

from cyberguard_vision.evaluate import evaluate


def data(tmp_path, states, intervals=None):
    pred = tmp_path / "pred.jsonl"
    pred.write_text("".join(json.dumps({"video": "test.avi", "seat_id": "S-08", "ts": i, "occupancy": state, "source": "SIMULATED"})+"\n" for i, state in enumerate(states)))
    labels = tmp_path / "labels.csv"
    with labels.open("w") as handle:
        writer = csv.writer(handle)
        writer.writerow(["video", "seat_id", "start_s", "end_s", "label", "split"])
        writer.writerows(intervals or [["test.avi", "S-08", 0, 5, "OCCUPIED", "test"], ["test.avi", "S-08", 5, 10, "EMPTY", "test"]])
    return pred, labels


def test_perfect_predictions(tmp_path):
    report = evaluate(*data(tmp_path, ["OCCUPIED"]*5+["EMPTY"]*5))
    assert report.coverage == 1 and report.unknown_rate == 0
    for values in report.per_class.values():
        assert values == {"precision": 1, "recall": 1, "f1": 1}


def test_all_unknown_is_not_empty_or_division_by_zero(tmp_path):
    report = evaluate(*data(tmp_path, ["UNKNOWN"]*10))
    assert report.unknown_rate == 1 and report.coverage == 0
    assert all(v is None for values in report.per_class.values() for v in values.values())


def test_hand_calculated_ten_sample_confusion(tmp_path):
    report = evaluate(*data(tmp_path, ["OCCUPIED"]*3+["EMPTY", "UNKNOWN"]+["OCCUPIED"]*2+["EMPTY"]*3))
    assert report.confusion == {"OCCUPIED": {"OCCUPIED": 3, "EMPTY": 1}, "EMPTY": {"OCCUPIED": 2, "EMPTY": 3}}
    assert report.unknown_rate == .1 and report.coverage == .9
    assert report.per_class["OCCUPIED"]["precision"] == pytest.approx(.6)
    assert report.per_class["OCCUPIED"]["recall"] == pytest.approx(.75)
    assert report.per_class["OCCUPIED"]["f1"] == pytest.approx(2/3)


def test_video_split_leakage_and_overlapping_labels_rejected(tmp_path):
    pred, labels = data(tmp_path, ["EMPTY"]*10, [
        ["test.avi", "S-08", 0, 5, "OCCUPIED", "train"],
        ["test.avi", "S-08", 5, 10, "EMPTY", "test"]])
    with pytest.raises(ValueError, match="split"):
        evaluate(pred, labels)
    pred, labels = data(tmp_path, ["EMPTY"]*10, [
        ["test.avi", "S-08", 0, 6, "OCCUPIED", "test"],
        ["test.avi", "S-08", 5, 10, "EMPTY", "test"]])
    with pytest.raises(ValueError, match="overlap"):
        evaluate(pred, labels)


def test_no_prediction_before_first_event_and_interval_boundaries(tmp_path):
    pred, labels = data(tmp_path, [], [["test.avi", "S-08", .25, 2, "EMPTY", "test"]])
    report = evaluate(pred, labels, sample_hz=2)
    assert report.samples == 3 and report.unknown_rate == 1


def test_canonical_events_use_start_metadata(tmp_path):
    from datetime import datetime, timezone
    from cyberguard_vision.publisher import make_event
    from cyberguard_vision.tracker import StateChange
    pred, labels = data(tmp_path, [], [["test.avi", "S-08", 0, 2, "EMPTY", "test"]])
    pred.write_text(json.dumps(make_event("cam-a", StateChange("S-08", "EMPTY", 1, 0), datetime(2026, 1, 1, tzinfo=timezone.utc), "SIMULATED"))+"\n")
    pred.with_name(pred.name+".meta.json").write_text(json.dumps({"video": "test.avi", "start_at": "2026-01-01T00:00:00Z", "source": "SIMULATED"}))
    assert evaluate(pred, labels).per_class["EMPTY"]["f1"] == 1


def test_mismatched_prediction_metadata_checksum_rejected(tmp_path):
    pred, labels = data(tmp_path, ["EMPTY"]*10)
    pred.with_name(pred.name+".meta.json").write_text(json.dumps({"prediction_sha256": "incorrect"}))
    with pytest.raises(ValueError, match="checksum"):
        evaluate(pred, labels)


def test_split_is_by_video_and_filters_samples(tmp_path):
    pred, labels = data(tmp_path, ["EMPTY"]*10, [
        ["train.avi", "S-08", 0, 3, "OCCUPIED", "train"],
        ["test.avi", "S-08", 0, 2, "EMPTY", "test"]])
    assert evaluate(pred, labels, split="test").samples == 2
    assert evaluate(pred, labels, split="train").unknown_rate == 1


def test_incomplete_run_metadata_prevents_carryforward_metrics(tmp_path):
    pred, labels = data(tmp_path, ["OCCUPIED"])
    pred.with_name(pred.name+".meta.json").write_text(json.dumps({"video": "test.avi", "processing": {
        "source_type": "file", "complete": False, "termination_reason": "file_decode_error",
        "processed_start_s": 0, "processed_end_s": 1, "end_inclusive": False}}))
    with pytest.raises(ValueError, match="incomplete"):
        evaluate(pred, labels)


def test_complete_run_cannot_cover_labels_beyond_processed_extent(tmp_path):
    pred, labels = data(tmp_path, ["OCCUPIED"])
    pred.with_name(pred.name+".meta.json").write_text(json.dumps({"video": "test.avi", "processing": {
        "source_type": "file", "complete": True, "termination_reason": "eof",
        "processed_start_s": 0, "processed_end_s": 1, "end_inclusive": True}}))
    with pytest.raises(ValueError, match="processed extent"):
        evaluate(pred, labels)
    labels.write_text("video,seat_id,start_s,end_s,label,split\ntest.avi,S-08,0,2,OCCUPIED,test\n")
    # The final sampled instant itself is covered, unlike a later carry-forward.
    assert evaluate(pred, labels).coverage == 1


def test_legacy_failed_run_metadata_is_also_rejected(tmp_path):
    pred, labels = data(tmp_path, ["OCCUPIED"])
    pred.with_name(pred.name+".meta.json").write_text(json.dumps({"video": "test.avi", "summary": {"failed_frames": 1}}))
    with pytest.raises(ValueError, match="incomplete"):
        evaluate(pred, labels)
