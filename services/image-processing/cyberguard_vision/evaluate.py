"""Evaluate video-separated interval labels, with UNKNOWN reported separately."""
from bisect import bisect_right
from collections import defaultdict
import csv
from dataclasses import asdict, dataclass
import hashlib
import json
import math
from pathlib import Path

from .cli import ArgumentParser, fail
from .config import identifier, number
from .io_utils import atomic_text, parse_datetime
from .publisher import STATES, validate_event

CLASSES = ("OCCUPIED", "EMPTY")


@dataclass(frozen=True)
class Report:
    confusion: dict
    per_class: dict
    unknown_rate: float
    coverage: float
    samples: int
    unknown_samples: int
    sample_hz: float
    split: str | None
    provenance: str

    def markdown(self):
        rows = ["| Class | Precision | Recall | F1 |", "|---|---:|---:|---:|"]
        for label, scores in self.per_class.items():
            values = ["undefined" if v is None else f"{v:.4f}" for v in scores.values()]
            rows.append(f"| {label} | {' | '.join(values)} |")
        rows += ["", f"Samples: {self.samples}; UNKNOWN: {self.unknown_rate:.4f}; coverage: {self.coverage:.4f}; provenance: {self.provenance}",
                 "", "Confusion (rows=truth, columns=prediction; UNKNOWN excluded):", "", json.dumps(self.confusion)]
        return "\n".join(rows)


def _labels(path, split):
    with Path(path).open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        required = {"video", "seat_id", "start_s", "end_s", "label"}
        if not required.issubset(reader.fieldnames or []):
            raise ValueError("Labels require video,seat_id,start_s,end_s,label")
        if split is not None and "split" not in reader.fieldnames:
            raise ValueError("Split selection requires a split column")
        rows, video_splits, intervals = [], {}, defaultdict(list)
        for row in reader:
            try:
                start, end = float(row["start_s"]), float(row["end_s"])
                number(start, "label start")
                number(end, "label end", positive=True)
                identifier(row["seat_id"], "seat_id")
                if not row["video"] or row["label"] not in CLASSES or start >= end:
                    raise ValueError()
                group = row.get("split")
                if group is not None and group not in {"train", "test"}:
                    raise ValueError("Label split must be train or test")
                if row["video"] in video_splits and video_splits[row["video"]] != group:
                    raise ValueError("A video cannot appear in both train and test splits")
                video_splits[row["video"]] = group
                intervals[row["video"], row["seat_id"]].append((start, end))
                if split is None or split == group:
                    rows.append((row["video"], row["seat_id"], start, end, row["label"]))
            except (TypeError, KeyError):
                raise ValueError("Invalid label row") from None
        for values in intervals.values():
            ordered = sorted(values)
            if any(a[1] > b[0] for a, b in zip(ordered, ordered[1:])):
                raise ValueError("Label intervals overlap for a video and seat")
        if not rows:
            raise ValueError("No label intervals for the selected split")
        return rows


def _predictions(path):
    path = Path(path)
    metadata_path = path.with_name(path.name+".meta.json")
    metadata = json.loads(metadata_path.read_text(encoding="utf-8")) if metadata_path.exists() else {}
    if not isinstance(metadata, dict):
        raise ValueError("Prediction metadata must be a mapping")
    if metadata.get("prediction_sha256") and hashlib.sha256(path.read_bytes()).hexdigest() != metadata["prediction_sha256"]:
        raise ValueError("Prediction file and metadata checksum do not match")
    processing = metadata.get("processing")
    extent = None
    if processing is not None:
        if not isinstance(processing, dict):
            raise ValueError("Invalid processing metadata")
        if processing.get("source_type") == "file":
            if processing.get("complete") is not True:
                raise ValueError("Prediction file is incomplete; rerun the source before evaluation")
            start, end = processing.get("processed_start_s"), processing.get("processed_end_s")
            number(start, "processed extent start")
            number(end, "processed extent end")
            if end < start or type(processing.get("end_inclusive")) is not bool or not metadata.get("video"):
                raise ValueError("Invalid processed extent metadata")
            extent = (metadata["video"], start, end, processing["end_inclusive"])
    elif metadata.get("summary", {}).get("failed_frames", 0) > 0:
        # Older runner metadata did not mark completion, but known file failures
        # must still never produce apparently complete carry-forward metrics.
        raise ValueError("Prediction file is incomplete; legacy metadata records failed frames")
    timelines, sources = defaultdict(dict), set()
    with path.open(encoding="utf-8") as handle:
        for line in handle:
            if not line.strip():
                continue
            try:
                record = json.loads(line)
                if not isinstance(record, dict):
                    raise ValueError()
                if "ts" in record and "video" in record:
                    video, ts = record["video"], record["ts"]
                    if not isinstance(video, str) or not video:
                        raise ValueError()
                else:
                    validate_event(record)
                    if not metadata.get("video") or not metadata.get("start_at"):
                        raise ValueError("Canonical events require a .meta.json with video and start_at")
                    video = metadata["video"]
                    ts = (parse_datetime(record["observed_at"])-parse_datetime(metadata["start_at"])).total_seconds()
                number(ts, "prediction timestamp")
                identifier(record["seat_id"], "seat_id")
                state = record["occupancy"]
                if state not in STATES:
                    raise ValueError()
                key = (video, record["seat_id"])
                if ts in timelines[key] and timelines[key][ts] != state:
                    raise ValueError("Conflicting predictions for a video, seat and timestamp")
                timelines[key][ts] = state
                sources.add(record.get("source", metadata.get("source", "UNVERIFIED")))
            except (TypeError, KeyError):
                raise ValueError("Invalid prediction record") from None
    return {key: (sorted(values), [values[t] for t in sorted(values)]) for key, values in timelines.items()}, sources, extent


def evaluate(pred_jsonl, labels_csv, sample_hz=1.0, *, split=None) -> Report:
    number(sample_hz, "sample_hz", positive=True)
    if split not in {None, "train", "test"}:
        raise ValueError("split must be train or test")
    labels = _labels(labels_csv, split)
    predictions, sources, extent = _predictions(pred_jsonl)
    confusion = {truth: {pred: 0 for pred in CLASSES} for truth in CLASSES}
    samples = unknown = 0
    for video, seat, start, end, truth in labels:
        times, states = predictions.get((video, seat), ([], []))
        # Intervals are half-open, sampled on a video-wide k/sample_hz grid.
        for index in range(math.ceil(start*sample_hz-1e-9), math.ceil(end*sample_hz-1e-9)):
            ts = index/sample_hz
            if extent is not None and video == extent[0]:
                _, extent_start, extent_end, inclusive = extent
                if ts < extent_start or ts > extent_end or (not inclusive and ts == extent_end):
                    raise ValueError("Label samples extend beyond the processed extent")
            pos = bisect_right(times, ts+1e-9)-1
            predicted = states[pos] if pos >= 0 else "UNKNOWN"
            samples += 1
            if predicted == "UNKNOWN":
                unknown += 1
            else:
                confusion[truth][predicted] += 1
    if samples == 0:
        raise ValueError("Label intervals contain no samples at the selected frequency")
    metrics = {}
    for label in CLASSES:
        tp = confusion[label][label]
        fp = sum(confusion[other][label] for other in CLASSES if other != label)
        fn = sum(confusion[label][other] for other in CLASSES if other != label)
        metrics[label] = {"precision": tp/(tp+fp) if tp+fp else None,
                          "recall": tp/(tp+fn) if tp+fn else None,
                          "f1": 2*tp/(2*tp+fp+fn) if 2*tp+fp+fn else None}
    provenance = "SIMULATED" if "SIMULATED" in sources else "UNVERIFIED" if not sources or "UNVERIFIED" in sources else ",".join(sorted(sources))
    return Report(confusion, metrics, unknown/samples, (samples-unknown)/samples, samples, unknown, sample_hz, split, provenance)


def main(argv=None):
    try:
        p = ArgumentParser(description=__doc__)
        p.add_argument("--pred", required=True)
        p.add_argument("--labels", required=True)
        p.add_argument("--sample-hz", type=float, default=1)
        p.add_argument("--split", choices=["train", "test"], default="test")
        p.add_argument("--out", required=True)
        args = p.parse_args(argv)
        report = evaluate(args.pred, args.labels, args.sample_hz, split=args.split)
        atomic_text(args.out, json.dumps(asdict(report), indent=2, allow_nan=False)+"\n")
        print(report.markdown())
        return 0
    except ValueError:
        return fail("Invalid evaluation input; check completion/processed extent, JSONL, metadata, labels, split and sample frequency")
    except OSError:
        return fail("Cannot read evaluation inputs or write report")


if __name__ == "__main__":
    raise SystemExit(main())
