import json
from pathlib import Path
from typing import Any, Tuple, Union
import pandas as pd

EVENT_TYPES_PATH = Path(__file__).resolve().parents[3] / "packages/shared-contracts/event-types.json"

def get_known_event_types() -> set[str]:
    if EVENT_TYPES_PATH.exists():
        with open(EVENT_TYPES_PATH, "r", encoding="utf-8") as f:
            return set(json.load(f).keys())
    return set()

def quality_report(
    data: Union[list[dict[str, Any]], pd.DataFrame],
    output_path: Union[str, Path, None] = None,
) -> Tuple[dict[str, Any], pd.DataFrame]:
    """
    Inspect raw event records or DataFrame, compute data quality metrics,
    and return (report_dict, clean_df).
    """
    if isinstance(data, list):
        records = list(data)
    else:
        records = data.to_dict(orient="records")

    known_types = get_known_event_types()
    
    seen_ids = set()
    duplicates_removed = 0
    invalid_timestamps = 0
    unknown_event_types = 0
    
    clean_records = []
    
    for r in records:
        eid = r.get("event_id")
        if not eid or eid in seen_ids:
            duplicates_removed += 1
            continue
        seen_ids.add(eid)

        ts = str(r.get("occurred_at", ""))
        if not ts.endswith("Z"):
            try:
                # Test parsing
                parsed = pd.to_datetime(ts, utc=True)
                if pd.isna(parsed):
                    invalid_timestamps += 1
                    continue
            except Exception:
                invalid_timestamps += 1
                continue
        else:
            try:
                parsed = pd.to_datetime(ts, utc=True)
                if pd.isna(parsed):
                    invalid_timestamps += 1
                    continue
            except Exception:
                invalid_timestamps += 1
                continue

        ev_type = str(r.get("event_type", ""))
        if known_types and ev_type not in known_types:
            unknown_event_types += 1

        clean_records.append(r)

    clean_df = pd.DataFrame(clean_records)
    if not clean_df.empty:
        clean_df["occurred_at_dt"] = pd.to_datetime(clean_df["occurred_at"], utc=True)
        clean_df = clean_df.sort_values(by="occurred_at_dt").reset_index(drop=True)
        min_ts = clean_df["occurred_at_dt"].min().strftime("%Y-%m-%dT%H:%M:%S.000Z")
        max_ts = clean_df["occurred_at_dt"].max().strftime("%Y-%m-%dT%H:%M:%S.000Z")
        time_range = {"min": min_ts, "max": max_ts}
        clean_df = clean_df.drop(columns=["occurred_at_dt"])
    else:
        time_range = None

    standard_cols = [
        "event_id", "event_type", "occurred_at", "actor_id", "actor_type",
        "entity_type", "entity_id", "request_id", "severity", "source",
        "zone_code", "metadata"
    ]
    missing_by_column = {}
    for col in standard_cols:
        if col in clean_df.columns:
            missing_by_column[col] = int(clean_df[col].isna().sum())
        else:
            missing_by_column[col] = len(clean_df)

    events_by_source = {}
    if "source" in clean_df.columns:
        events_by_source = {k: int(v) for k, v in clean_df["source"].value_counts().items()}

    report = {
        "rows": len(clean_df),
        "duplicates_removed": duplicates_removed,
        "missing_by_column": missing_by_column,
        "invalid_timestamps": invalid_timestamps,
        "unknown_event_types": unknown_event_types,
        "time_range": time_range,
        "events_by_source": events_by_source,
    }

    if output_path:
        out = Path(output_path)
        out.parent.mkdir(parents=True, exist_ok=True)
        with open(out, "w", encoding="utf-8") as f:
            json.dump(report, f, indent=2, ensure_ascii=False)

    return report, clean_df
