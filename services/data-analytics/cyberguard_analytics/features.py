from typing import Any, Union
import pandas as pd

def build(df: pd.DataFrame) -> dict[str, pd.DataFrame]:
    """
    Build analytics feature DataFrames from an events DataFrame:
    - login_fail_5m
    - denied_rate_1m
    - refunds_per_day
    - seat_mismatch_durations
    - actions_by_hour_local
    """
    if df.empty:
        return {
            "login_fail_5m": pd.DataFrame(),
            "denied_rate_1m": pd.DataFrame(),
            "refunds_per_day": pd.DataFrame(),
            "seat_mismatch_durations": pd.DataFrame(),
            "actions_by_hour_local": pd.DataFrame(),
        }

    work = df.copy()
    if not pd.api.types.is_datetime64_any_dtype(work["occurred_at"]):
        work["occurred_at"] = pd.to_datetime(work["occurred_at"], utc=True)
    elif work["occurred_at"].dt.tz is None:
        work["occurred_at"] = work["occurred_at"].dt.tz_localize("UTC")

    # 1. login_fail_5m
    login_fails = work[work["event_type"] == "AUTH_LOGIN_FAILED"].copy()
    if not login_fails.empty:
        login_fails["username"] = login_fails["metadata"].apply(
            lambda m: m.get("username") if isinstance(m, dict) else None
        ).fillna(login_fails["actor_id"]).fillna("anonymous")
        login_fails["ip"] = login_fails["metadata"].apply(
            lambda m: m.get("ip") if isinstance(m, dict) else None
        ).fillna("unknown")
        login_fail_5m = (
            login_fails.set_index("occurred_at")
            .groupby(["username", "ip"])
            .rolling("5min")["event_id"]
            .count()
            .reset_index(name="login_fails_5m")
        )
    else:
        login_fail_5m = pd.DataFrame(columns=["username", "ip", "occurred_at", "login_fails_5m"])

    # 2. denied_rate_1m
    denied = work[work["event_type"] == "ACCESS_DENIED"].copy()
    if not denied.empty:
        denied["actor"] = denied["actor_id"].fillna("anonymous")
        denied_rate_1m = (
            denied.set_index("occurred_at")
            .groupby("actor")
            .rolling("1min")["event_id"]
            .count()
            .reset_index(name="denied_count_1m")
        )
    else:
        denied_rate_1m = pd.DataFrame(columns=["actor", "occurred_at", "denied_count_1m"])

    # 3. refunds_per_day
    refunds = work[work["event_type"] == "REFUND_CONFIRMED"].copy()
    if not refunds.empty:
        refunds["actor"] = refunds["actor_id"].fillna("anonymous")
        refunds["date"] = refunds["occurred_at"].dt.tz_convert("Asia/Ho_Chi_Minh").dt.date
        refunds_per_day = (
            refunds.groupby(["actor", "date"])["event_id"]
            .count()
            .reset_index(name="refund_count")
        )
    else:
        refunds_per_day = pd.DataFrame(columns=["actor", "date", "refund_count"])

    # 4. seat_mismatch_durations
    mismatches = work[work["event_type"].isin(["SEAT_OCCUPIED_NO_SESSION", "SEAT_EMPTY_WITH_SESSION"])].copy()
    if not mismatches.empty:
        mismatches["duration_seconds"] = mismatches["metadata"].apply(
            lambda m: float(m.get("duration_seconds") or m.get("durationSeconds") or 0)
            if isinstance(m, dict) else 0.0
        )
        mismatches["seat_code"] = mismatches["metadata"].apply(
            lambda m: m.get("seatCode") or m.get("seat_id") if isinstance(m, dict) else None
        ).fillna(mismatches["entity_id"]).fillna("unknown")
        seat_mismatch_durations = mismatches[["event_id", "occurred_at", "seat_code", "duration_seconds"]].reset_index(drop=True)
    else:
        seat_mismatch_durations = pd.DataFrame(columns=["event_id", "occurred_at", "seat_code", "duration_seconds"])

    # 5. actions_by_hour_local
    local_hours = work["occurred_at"].dt.tz_convert("Asia/Ho_Chi_Minh").dt.hour
    actions_by_hour = local_hours.value_counts().sort_index().reset_index()
    actions_by_hour.columns = ["hour", "count"]

    return {
        "login_fail_5m": login_fail_5m,
        "denied_rate_1m": denied_rate_1m,
        "refunds_per_day": refunds_per_day,
        "seat_mismatch_durations": seat_mismatch_durations,
        "actions_by_hour_local": actions_by_hour,
    }
