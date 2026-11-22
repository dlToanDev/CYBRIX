import json
from pathlib import Path
from typing import Any, List, Union
import pandas as pd

DEFAULT_RULES_PATH = Path(__file__).resolve().parents[3] / "packages/shared-contracts/rules.json"

def load_rules(file_path: Union[str, Path, None] = None) -> dict[str, Any]:
    p = Path(file_path) if file_path else DEFAULT_RULES_PATH
    with open(p, "r", encoding="utf-8") as f:
        return json.load(f)

def group_value(event: dict[str, Any], key: str) -> str:
    meta = event.get("metadata") or {}
    if key == "actor_or_username":
        return str(event.get("actor_id") or meta.get("username") or "anonymous")
    if key == "ip":
        return str(meta.get("ip") or event.get("ip") or "unknown")
    return str(event.get(key) or meta.get(key) or "unknown")

def _format_utc_ts(val: Any) -> str:
    if isinstance(val, str) and val.endswith("Z") and "T" in val:
        return val
    dt = pd.to_datetime(val, utc=True)
    return dt.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"

def candidate(
    rule_id: str,
    events: list[dict[str, Any]],
    cfg: dict[str, Any],
    group_key: str,
    score: float = 1.0,
) -> dict[str, Any]:
    simulated = any(
        e.get("source") in ("SIMULATED", "SYNTHETIC")
        or (e.get("metadata") or {}).get("source") == "SIMULATED"
        or (e.get("metadata") or {}).get("synthetic") is True
        for e in events
    )
    score_val = int(score) if score == int(score) else round(float(score), 4)
    
    start_ts = _format_utc_ts(events[0]["occurred_at"])
    end_ts = _format_utc_ts(events[-1]["occurred_at"])

    return {
        "rule_id": rule_id,
        "rule_version": cfg.get("version", "1.0.0"),
        "group_key": group_key,
        "window_start": start_ts,
        "window_end": end_ts,
        "source_event_ids": [e["event_id"] for e in events],
        "score": score_val,
        "severity": cfg["severity"],
        "summary": f"{'[SIMULATED] ' if simulated else ''}{rule_id}: {len(events)} event(s); cần kiểm tra",
    }

def _to_ms(occurred_at: str) -> float:
    return pd.to_datetime(occurred_at, utc=True).timestamp() * 1000.0

def burst(
    events: list[dict[str, Any]],
    cfg: dict[str, Any],
    rule_id: str,
    event_type: str,
) -> list[dict[str, Any]]:
    groups: dict[str, dict[str, Any]] = {}
    candidates: list[dict[str, Any]] = []

    for event in events:
        if event.get("event_type") != event_type:
            continue
            
        group_fields = cfg.get("group_by", ["actor_id"])
        key = "|".join(group_value(event, f) for f in group_fields)
        
        if key not in groups:
            groups[key] = {"window": [], "cooldown_until": -float("inf")}
            
        group = groups[key]
        now = _to_ms(event["occurred_at"])
        
        if now < group["cooldown_until"]:
            continue
            
        window_ms = cfg["window_seconds"] * 1000.0
        group["window"] = [
            e for e in group["window"] if now - _to_ms(e["occurred_at"]) <= window_ms
        ]
        group["window"].append(event)
        
        if len(group["window"]) >= cfg["threshold"]:
            score = len(group["window"]) / cfg["threshold"]
            candidates.append(candidate(rule_id, group["window"], cfg, key, score))
            cooldown_ms = (cfg.get("cooldown_seconds") or cfg["window_seconds"]) * 1000.0
            group["cooldown_until"] = now + cooldown_ms
            group["window"] = []

    return candidates

def detect_failed_login(events: list[dict[str, Any]], cfg: dict[str, Any]) -> list[dict[str, Any]]:
    return burst(events, cfg, "failed_login_burst", "AUTH_LOGIN_FAILED")

def detect_access_denied(events: list[dict[str, Any]], cfg: dict[str, Any]) -> list[dict[str, Any]]:
    return burst(events, cfg, "access_denied_burst", "ACCESS_DENIED")

def detect_refund_repeat(events: list[dict[str, Any]], cfg: dict[str, Any]) -> list[dict[str, Any]]:
    return burst(events, cfg, "refund_repeat", "REFUND_CONFIRMED")

def detect_off_hours(events: list[dict[str, Any]], cfg: dict[str, Any]) -> list[dict[str, Any]]:
    candidates = []
    tz_str = cfg.get("timezone", "Asia/Ho_Chi_Minh")
    start_time, end_time = cfg["business_hours_local"]
    allowed_types = set(cfg.get("event_types", []))

    for event in events:
        if event.get("event_type") not in allowed_types:
            continue
            
        dt_local = pd.to_datetime(event["occurred_at"], utc=True).tz_convert(tz_str)
        t_str = dt_local.strftime("%H:%M")
        
        if start_time <= end_time:
            is_off = t_str < start_time or t_str >= end_time
        else:
            is_off = t_str < start_time and t_str >= end_time
            
        if is_off:
            actor = str(event.get("actor_id") or "SYSTEM")
            candidates.append(candidate("off_hours_sensitive_change", [event], cfg, actor, 1))

    return candidates

def detect_seat_mismatch(events: list[dict[str, Any]], cfg: dict[str, Any]) -> list[dict[str, Any]]:
    last_cooldown: dict[str, float] = {}
    candidates = []
    min_dur = cfg["min_duration_seconds"]
    mismatch_types = {"SEAT_OCCUPIED_NO_SESSION", "SEAT_EMPTY_WITH_SESSION"}

    for event in events:
        if event.get("event_type") not in mismatch_types:
            continue
            
        meta = event.get("metadata") or {}
        duration = float(meta.get("duration_seconds") or meta.get("durationSeconds") or 0)
        if duration < min_dur:
            continue
            
        key = str(event.get("entity_id") or meta.get("seatCode") or meta.get("seat_id") or "unknown")
        now = _to_ms(event["occurred_at"])
        
        if now < last_cooldown.get(key, -float("inf")):
            continue
            
        candidates.append(candidate("seat_session_mismatch", [event], cfg, key, duration / min_dur))
        cooldown_ms = (cfg.get("cooldown_seconds") or min_dur) * 1000.0
        last_cooldown[key] = now + cooldown_ms

    return candidates

def run_all(
    events: Union[list[dict[str, Any]], pd.DataFrame],
    config: dict[str, Any],
) -> list[dict[str, Any]]:
    if isinstance(events, pd.DataFrame):
        records = events.to_dict(orient="records")
    else:
        records = list(events)

    # Sort deterministically by occurred_at then event_id
    records.sort(key=lambda e: (_to_ms(e["occurred_at"]), str(e.get("event_id", ""))))

    version = config.get("version", "1.0.0")
    detectors = [
        ("failed_login_burst", detect_failed_login),
        ("access_denied_burst", detect_access_denied),
        ("off_hours_sensitive_change", detect_off_hours),
        ("seat_session_mismatch", detect_seat_mismatch),
        ("refund_repeat", detect_refund_repeat),
    ]

    all_candidates: list[dict[str, Any]] = []
    for rule_id, detector_fn in detectors:
        if rule_id in config:
            rule_cfg = {**config[rule_id], "version": version}
            all_candidates.extend(detector_fn(records, rule_cfg))

    return all_candidates
