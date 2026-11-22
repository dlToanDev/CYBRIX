import datetime
import random
from typing import Any, Tuple
import pandas as pd

DEMO_EVENTS_2026_11_21 = [
    {
        "event_id": "demo-login-1",
        "event_type": "AUTH_LOGIN_FAILED",
        "occurred_at": "2026-11-21T03:00:00.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": None,
        "request_id": None,
        "severity": "LOW",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {"ip": "192.0.2.10", "username": "demo-user"},
        "_label": "anomaly",
        "_scenario_id": "demo_bf_login",
        "_scenario_type": "brute_force_login",
    },
    {
        "event_id": "demo-login-2",
        "event_type": "AUTH_LOGIN_FAILED",
        "occurred_at": "2026-11-21T03:01:00.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": None,
        "request_id": None,
        "severity": "LOW",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {"ip": "192.0.2.10", "username": "demo-user"},
        "_label": "anomaly",
        "_scenario_id": "demo_bf_login",
        "_scenario_type": "brute_force_login",
    },
    {
        "event_id": "demo-login-3",
        "event_type": "AUTH_LOGIN_FAILED",
        "occurred_at": "2026-11-21T03:02:00.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": None,
        "request_id": None,
        "severity": "LOW",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {"ip": "192.0.2.10", "username": "demo-user"},
        "_label": "anomaly",
        "_scenario_id": "demo_bf_login",
        "_scenario_type": "brute_force_login",
    },
    {
        "event_id": "demo-login-4",
        "event_type": "AUTH_LOGIN_FAILED",
        "occurred_at": "2026-11-21T03:03:00.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": None,
        "request_id": None,
        "severity": "LOW",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {"ip": "192.0.2.10", "username": "demo-user"},
        "_label": "anomaly",
        "_scenario_id": "demo_bf_login",
        "_scenario_type": "brute_force_login",
    },
    {
        "event_id": "demo-login-5",
        "event_type": "AUTH_LOGIN_FAILED",
        "occurred_at": "2026-11-21T03:04:00.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": None,
        "request_id": None,
        "severity": "LOW",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {"ip": "192.0.2.10", "username": "demo-user"},
        "_label": "anomaly",
        "_scenario_id": "demo_bf_login",
        "_scenario_type": "brute_force_login",
    },
    {
        "event_id": "demo-denied-1",
        "event_type": "ACCESS_DENIED",
        "occurred_at": "2026-11-21T03:10:00.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": None,
        "request_id": None,
        "severity": "MEDIUM",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {},
        "_label": "anomaly",
        "_scenario_id": "demo_access_denied",
        "_scenario_type": "access_denied_burst",
    },
    {
        "event_id": "demo-denied-2",
        "event_type": "ACCESS_DENIED",
        "occurred_at": "2026-11-21T03:10:20.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": None,
        "request_id": None,
        "severity": "MEDIUM",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {},
        "_label": "anomaly",
        "_scenario_id": "demo_access_denied",
        "_scenario_type": "access_denied_burst",
    },
    {
        "event_id": "demo-denied-3",
        "event_type": "ACCESS_DENIED",
        "occurred_at": "2026-11-21T03:10:40.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": None,
        "request_id": None,
        "severity": "MEDIUM",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {},
        "_label": "anomaly",
        "_scenario_id": "demo_access_denied",
        "_scenario_type": "access_denied_burst",
    },
    {
        "event_id": "demo-price-night",
        "event_type": "PRICE_CHANGED",
        "occurred_at": "2026-11-21T16:30:00.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": None,
        "request_id": None,
        "severity": "MEDIUM",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {},
        "_label": "anomaly",
        "_scenario_id": "demo_price_night",
        "_scenario_type": "off_hours_price_change",
    },
    {
        "event_id": "demo-price-day",
        "event_type": "PRICE_CHANGED",
        "occurred_at": "2026-11-21T03:00:00.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": None,
        "request_id": None,
        "severity": "MEDIUM",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {},
        "_label": "normal",
        "_scenario_id": "demo_price_day",
        "_scenario_type": "business_hour_change",
    },
    {
        "event_id": "demo-refund-1",
        "event_type": "REFUND_CONFIRMED",
        "occurred_at": "2026-11-21T03:20:00.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": None,
        "request_id": None,
        "severity": "MEDIUM",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {"amountVnd": 10000},
        "_label": "anomaly",
        "_scenario_id": "demo_refund_repeat",
        "_scenario_type": "refund_repeat",
    },
    {
        "event_id": "demo-refund-2",
        "event_type": "REFUND_CONFIRMED",
        "occurred_at": "2026-11-21T03:21:00.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": None,
        "request_id": None,
        "severity": "MEDIUM",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {"amountVnd": 10000},
        "_label": "anomaly",
        "_scenario_id": "demo_refund_repeat",
        "_scenario_type": "refund_repeat",
    },
    {
        "event_id": "demo-refund-3",
        "event_type": "REFUND_CONFIRMED",
        "occurred_at": "2026-11-21T03:22:00.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": None,
        "request_id": None,
        "severity": "MEDIUM",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {"amountVnd": 10000},
        "_label": "anomaly",
        "_scenario_id": "demo_refund_repeat",
        "_scenario_type": "refund_repeat",
    },
    {
        "event_id": "demo-mismatch",
        "event_type": "SEAT_OCCUPIED_NO_SESSION",
        "occurred_at": "2026-11-21T03:30:00.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": "S-08",
        "request_id": None,
        "severity": "LOW",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {"durationSeconds": 180, "duration_seconds": 180, "seatCode": "S-08"},
        "_label": "anomaly",
        "_scenario_id": "demo_seat_mismatch",
        "_scenario_type": "seat_occupied_no_session",
    },
    {
        "event_id": "demo-session",
        "event_type": "SESSION_STARTED",
        "occurred_at": "2026-11-21T03:40:00.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": "session",
        "entity_id": "demo-session-1",
        "request_id": None,
        "severity": "INFO",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {},
        "_label": "normal",
        "_scenario_id": "demo_session",
        "_scenario_type": "normal_traffic",
    },
    {
        "event_id": "demo-payment",
        "event_type": "PAYMENT_CONFIRMED",
        "occurred_at": "2026-11-21T04:00:00.000Z",
        "actor_id": "demo-user",
        "actor_type": "USER",
        "entity_type": None,
        "entity_id": "demo-session-1",
        "request_id": None,
        "severity": "INFO",
        "source": "SIMULATED",
        "zone_code": "A",
        "metadata": {"amountVnd": 25000, "amount_vnd": 25000},
        "_label": "normal",
        "_scenario_id": "demo_payment",
        "_scenario_type": "normal_traffic",
    },
]

def _format_utc(dt: datetime.datetime) -> str:
    """Format datetime as UTC ISO-8601 string ending with Z."""
    return dt.strftime("%Y-%m-%dT%H:%M:%S.000Z")

def generate(
    seed: int = 42,
    days: int = 7,
    start: str = "2026-11-15",
    n_target: int = 1000,
) -> Tuple[pd.DataFrame, pd.DataFrame]:
    """
    Generate synthetic system events and corresponding ground truth labels.
    Returns (events_df, labels_df).
    """
    rng = random.Random(seed)
    start_dt = datetime.datetime.fromisoformat(f"{start}T00:00:00+00:00")
    
    events: list[dict[str, Any]] = []
    labels: list[dict[str, str]] = []
    event_counter = 0

    # Include the 16 fixture events for 2026-11-21
    for demo in DEMO_EVENTS_2026_11_21:
        ev = {k: v for k, v in demo.items() if not k.startswith("_")}
        lb = {
            "event_id": demo["event_id"],
            "label": demo["_label"],
            "scenario_id": demo["_scenario_id"],
            "scenario_type": demo["_scenario_type"],
        }
        events.append(ev)
        labels.append(lb)

    def add_event(
        dt: datetime.datetime,
        event_type: str,
        severity: str,
        actor_id: str | None = None,
        actor_type: str | None = "USER",
        entity_type: str | None = None,
        entity_id: str | None = None,
        zone_code: str | None = "A",
        metadata: dict | None = None,
        label: str = "normal",
        scenario_id: str = "normal_traffic",
        scenario_type: str = "normal_traffic",
    ):
        dt = avoid_vn_fixture_date(dt)
        nonlocal event_counter
        event_counter += 1
        eid = f"evt_synth_{seed}_{event_counter:06d}"
        
        ev = {
            "event_id": eid,
            "event_type": event_type,
            "occurred_at": _format_utc(dt),
            "actor_id": actor_id,
            "actor_type": actor_type,
            "entity_type": entity_type,
            "entity_id": entity_id,
            "request_id": f"req_{event_counter:06d}",
            "severity": severity,
            "source": "SIMULATED",
            "zone_code": zone_code,
            "metadata": metadata or {},
        }
        lb = {
            "event_id": eid,
            "label": label,
            "scenario_id": scenario_id,
            "scenario_type": scenario_type,
        }
        events.append(ev)
        labels.append(lb)

    # Helper to avoid the 2026-11-21 date in Asia/Ho_Chi_Minh (UTC+7)
    vn_day_start = datetime.datetime(2026, 11, 20, 17, 0, 0, tzinfo=datetime.timezone.utc)
    vn_day_end = datetime.datetime(2026, 11, 21, 17, 0, 0, tzinfo=datetime.timezone.utc)

    def avoid_vn_fixture_date(dt: datetime.datetime) -> datetime.datetime:
        if vn_day_start <= dt < vn_day_end:
            return dt - datetime.timedelta(days=2)
        return dt

    safe_days = [0, 1, 2, 3, 4, 5]

    users = ["user_alpha", "user_beta", "user_gamma", "user_delta"]
    ips = ["192.168.1.101", "192.168.1.102", "192.168.1.103", "192.168.1.104"]
    stations = ["ST-A01", "ST-A02", "ST-B01", "ST-B02", "ST-VIP1"]

    # 1. Anomaly scenarios: >= 3 instances of each scenario_type (in addition to 2026-11-21 demo)
    # 1a. Brute force login (3 more instances)
    for i in range(3):
        scen_id = f"bf_login_{i+1}"
        day_offset = rng.choice(safe_days)
        hour = rng.randint(8, 20)
        base_time = start_dt + datetime.timedelta(days=day_offset, hours=hour, minutes=rng.randint(0, 45))
        u = users[i % len(users)]
        ip = ips[i % len(ips)]
        num_fails = rng.randint(5, 7)
        for f_idx in range(num_fails):
            t = base_time + datetime.timedelta(seconds=f_idx * 35) # all within ~210s <= 300s
            add_event(
                dt=t,
                event_type="AUTH_LOGIN_FAILED",
                severity="LOW",
                actor_id=u,
                actor_type="USER",
                metadata={"ip": ip, "username": u},
                label="anomaly",
                scenario_id=scen_id,
                scenario_type="brute_force_login",
            )

    # 1b. Access denied burst (3 more instances)
    for i in range(3):
        scen_id = f"access_denied_{i+1}"
        day_offset = rng.choice(safe_days)
        hour = rng.randint(8, 20)
        base_time = start_dt + datetime.timedelta(days=day_offset, hours=hour, minutes=rng.randint(0, 45))
        u = users[i % len(users)]
        num_burst = rng.randint(3, 4)
        for b_idx in range(num_burst):
            t = base_time + datetime.timedelta(seconds=b_idx * 15) # within <= 60s
            add_event(
                dt=t,
                event_type="ACCESS_DENIED",
                severity="MEDIUM",
                actor_id=u,
                actor_type="USER",
                metadata={"resource": "/api/v1/admin/users", "reason": "FORBIDDEN"},
                label="anomaly",
                scenario_id=scen_id,
                scenario_type="access_denied_burst",
            )

    # 1c. Off-hours price change (3 more instances)
    for i in range(3):
        scen_id = f"off_hours_price_{i+1}"
        day_offset = rng.choice(safe_days)
        # 17:00 UTC = 00:00 VN (Midnight)
        t = start_dt + datetime.timedelta(days=day_offset, hours=17 + i, minutes=rng.randint(5, 50))
        add_event(
            dt=t,
            event_type="PRICE_CHANGED",
            severity="MEDIUM",
            actor_id="admin_01",
            actor_type="USER",
            entity_type="pricing_rule",
            entity_id="rule_std_01",
            metadata={"old_rate": 10000, "new_rate": 5000},
            label="anomaly",
            scenario_id=scen_id,
            scenario_type="off_hours_price_change",
        )

    # 1d. Off-hours role change (3 instances)
    for i in range(3):
        scen_id = f"off_hours_role_{i+1}"
        day_offset = rng.choice(safe_days)
        # 18:30 UTC = 01:30 VN
        t = start_dt + datetime.timedelta(days=day_offset, hours=18, minutes=10 + i * 15)
        add_event(
            dt=t,
            event_type="ROLE_CHANGED",
            severity="MEDIUM",
            actor_id="admin_01",
            actor_type="USER",
            entity_type="user",
            entity_id=f"user_promoted_{i}",
            metadata={"old_role": "STAFF", "new_role": "ADMIN"},
            label="anomaly",
            scenario_id=scen_id,
            scenario_type="off_hours_role_change",
        )

    # 1e. Seat occupied no session (3 more instances)
    for i in range(3):
        scen_id = f"seat_mismatch_{i+1}"
        day_offset = rng.choice(safe_days)
        t = start_dt + datetime.timedelta(days=day_offset, hours=rng.randint(9, 21), minutes=rng.randint(0, 50))
        st = stations[i % len(stations)]
        duration = rng.randint(190, 360) # >= 180s
        add_event(
            dt=t,
            event_type="SEAT_OCCUPIED_NO_SESSION",
            severity="LOW",
            actor_id="camera_01",
            actor_type="SERVICE",
            entity_type="seat",
            entity_id=st,
            metadata={"seatCode": st, "duration_seconds": duration, "durationSeconds": duration},
            label="anomaly",
            scenario_id=scen_id,
            scenario_type="seat_occupied_no_session",
        )

    # 1f. Refund repeat (3 more instances)
    for i in range(3):
        scen_id = f"refund_repeat_{i+1}"
        day_offset = rng.choice(safe_days)
        base_time = start_dt + datetime.timedelta(days=day_offset, hours=10, minutes=10)
        u = users[i % len(users)]
        for r_idx in range(3): # threshold is 3 in 24h
            t = base_time + datetime.timedelta(hours=r_idx * 2, minutes=r_idx * 5)
            add_event(
                dt=t,
                event_type="REFUND_CONFIRMED",
                severity="MEDIUM",
                actor_id=u,
                actor_type="USER",
                entity_type="payment",
                entity_id=f"pay_ref_{i}_{r_idx}",
                metadata={"amount_vnd": 50000, "amountVnd": 50000, "reason": "customer complaint"},
                label="anomaly",
                scenario_id=scen_id,
                scenario_type="refund_repeat",
            )

    # 2. Near-threshold normal scenarios
    for i in range(3):
        scen_id = f"near_login_4_{i+1}"
        day_offset = rng.choice(safe_days)
        base_time = start_dt + datetime.timedelta(days=day_offset, hours=11, minutes=rng.randint(0, 40))
        for f_idx in range(4):
            t = base_time + datetime.timedelta(seconds=f_idx * 40)
            add_event(
                dt=t,
                event_type="AUTH_LOGIN_FAILED",
                severity="LOW",
                actor_id="near_user_1",
                metadata={"ip": "10.0.0.99", "username": "near_user_1"},
                label="normal",
                scenario_id=scen_id,
                scenario_type="near_login_fail_4_in_5m",
            )

    for i in range(3):
        scen_id = f"near_login_7m_{i+1}"
        day_offset = rng.choice(safe_days)
        base_time = start_dt + datetime.timedelta(days=day_offset, hours=14, minutes=rng.randint(0, 40))
        for f_idx in range(5):
            t = base_time + datetime.timedelta(seconds=f_idx * 80)
            add_event(
                dt=t,
                event_type="AUTH_LOGIN_FAILED",
                severity="LOW",
                actor_id="near_user_2",
                metadata={"ip": "10.0.0.98", "username": "near_user_2"},
                label="normal",
                scenario_id=scen_id,
                scenario_type="near_login_fail_5_in_7m",
            )

    for i in range(3):
        scen_id = f"near_denied_{i+1}"
        day_offset = rng.choice(safe_days)
        base_time = start_dt + datetime.timedelta(days=day_offset, hours=15, minutes=rng.randint(0, 40))
        for b_idx in range(2):
            t = base_time + datetime.timedelta(seconds=b_idx * 20)
            add_event(
                dt=t,
                event_type="ACCESS_DENIED",
                severity="MEDIUM",
                actor_id="near_user_3",
                metadata={"resource": "/api/v1/secret"},
                label="normal",
                scenario_id=scen_id,
                scenario_type="near_access_denied_2",
            )

    for i in range(3):
        scen_id = f"norm_change_{i+1}"
        day_offset = rng.choice(safe_days)
        t = start_dt + datetime.timedelta(days=day_offset, hours=5, minutes=10 + i * 10)
        add_event(
            dt=t,
            event_type="PRICE_CHANGED" if i % 2 == 0 else "ROLE_CHANGED",
            severity="MEDIUM",
            actor_id="admin_01",
            entity_type="pricing_rule",
            entity_id="rule_std_01",
            metadata={"note": "business hour update"},
            label="normal",
            scenario_id=scen_id,
            scenario_type="business_hour_change",
        )

    for i in range(3):
        scen_id = f"near_seat_{i+1}"
        day_offset = rng.choice(safe_days)
        t = start_dt + datetime.timedelta(days=day_offset, hours=16, minutes=rng.randint(0, 50))
        st = stations[i % len(stations)]
        add_event(
            dt=t,
            event_type="SEAT_OCCUPIED_NO_SESSION",
            severity="LOW",
            actor_id="camera_01",
            actor_type="SERVICE",
            entity_type="seat",
            entity_id=st,
            metadata={"seatCode": st, "duration_seconds": 90, "durationSeconds": 90},
            label="normal",
            scenario_id=scen_id,
            scenario_type="near_seat_occupied",
        )

    for i in range(3):
        scen_id = f"near_refund_{i+1}"
        day_offset = rng.choice(safe_days)
        base_time = start_dt + datetime.timedelta(days=day_offset, hours=17, minutes=0)
        for r_idx in range(2):
            t = base_time + datetime.timedelta(hours=r_idx * 3)
            add_event(
                dt=t,
                event_type="REFUND_CONFIRMED",
                severity="MEDIUM",
                actor_id="near_user_refund",
                entity_type="payment",
                entity_id=f"pay_near_ref_{i}_{r_idx}",
                metadata={"amount_vnd": 20000, "amountVnd": 20000},
                label="normal",
                scenario_id=scen_id,
                scenario_type="near_refund_repeat",
            )

    # 3. Fill normal background events until n_target (or minimum 500)
    normal_types = [
        ("AUTH_LOGIN_SUCCESS", "INFO"),
        ("AUTH_LOGOUT", "INFO"),
        ("SESSION_STARTED", "INFO"),
        ("SESSION_ENDED", "INFO"),
        ("TOP_UP_CONFIRMED", "INFO"),
        ("PAYMENT_CONFIRMED", "INFO"),
        ("SEAT_OCCUPANCY_CHANGED", "INFO"),
    ]
    target_count = max(n_target, 500)
    while len(events) < target_count:
        day_offset = rng.choice(safe_days)
        second_offset = rng.randint(0, 86399)
        t = start_dt + datetime.timedelta(days=day_offset, seconds=second_offset)
        ev_type, sev = rng.choice(normal_types)
        st = rng.choice(stations)
        u = rng.choice(users)
        
        meta = {}
        if "LOGIN" in ev_type:
            meta = {"username": u, "ip": rng.choice(ips)}
        elif "PAYMENT" in ev_type or "TOP_UP" in ev_type:
            amt = rng.choice([20000, 50000, 100000])
            meta = {"amount_vnd": amt, "amountVnd": amt}
        elif "SEAT" in ev_type:
            meta = {"seatCode": st, "occupancy": rng.choice(["OCCUPIED", "EMPTY"])}

        add_event(
            dt=t,
            event_type=ev_type,
            severity=sev,
            actor_id=u if "SEAT" not in ev_type else "camera_01",
            actor_type="USER" if "SEAT" not in ev_type else "SERVICE",
            entity_type="station" if "SESSION" in ev_type else None,
            entity_id=st if "SESSION" in ev_type else None,
            zone_code=st.split("-")[1][0] if "-" in st else "A",
            metadata=meta,
            label="normal",
            scenario_id="bg_normal",
            scenario_type="normal_traffic",
        )

    paired = list(zip(events, labels))
    paired.sort(key=lambda pair: pair[0]["occurred_at"])

    sorted_events = [p[0] for p in paired]
    sorted_labels = [p[1] for p in paired]

    events_df = pd.DataFrame(sorted_events)
    labels_df = pd.DataFrame(sorted_labels)
    return events_df, labels_df
