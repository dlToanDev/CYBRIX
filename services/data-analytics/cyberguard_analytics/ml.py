from typing import Any, Tuple
import numpy as np
import pandas as pd
from sklearn.ensemble import IsolationForest

SEVERITY_WEIGHTS = {
    "INFO": 0,
    "LOW": 1,
    "MEDIUM": 2,
    "HIGH": 3,
    "CRITICAL": 4,
}

def extract_event_features(events_df: pd.DataFrame) -> pd.DataFrame:
    """
    Extract numerical feature vectors from events DataFrame for anomaly modeling.
    """
    if events_df.empty:
        return pd.DataFrame()

    df = events_df.copy()
    if not pd.api.types.is_datetime64_any_dtype(df["occurred_at"]):
        df["occurred_at"] = pd.to_datetime(df["occurred_at"], utc=True)
    elif df["occurred_at"].dt.tz is None:
        df["occurred_at"] = df["occurred_at"].dt.tz_localize("UTC")

    local_dt = df["occurred_at"].dt.tz_convert("Asia/Ho_Chi_Minh")

    feats = pd.DataFrame(index=df.index)
    feats["hour"] = local_dt.dt.hour
    feats["minute"] = local_dt.dt.minute
    feats["day_of_week"] = getattr(local_dt.dt, "day_of_week", local_dt.dt.dayofweek)
    feats["is_weekend"] = feats["day_of_week"].isin([5, 6]).astype(int)
    feats["is_night"] = feats["hour"].apply(lambda h: 1 if h < 7 or h >= 23 else 0)

    # Event types binary indicators
    feats["is_auth_fail"] = (df["event_type"] == "AUTH_LOGIN_FAILED").astype(int)
    feats["is_access_denied"] = (df["event_type"] == "ACCESS_DENIED").astype(int)
    feats["is_refund"] = (df["event_type"] == "REFUND_CONFIRMED").astype(int)
    feats["is_seat_mismatch"] = (df["event_type"] == "SEAT_OCCUPIED_NO_SESSION").astype(int)
    feats["is_price_or_role_change"] = df["event_type"].isin(["PRICE_CHANGED", "ROLE_CHANGED"]).astype(int)

    # Severity mapping
    feats["severity_level"] = df["severity"].map(lambda s: SEVERITY_WEIGHTS.get(str(s).upper(), 0)).fillna(0).astype(int)

    # Duration from metadata
    feats["duration_seconds"] = df["metadata"].apply(
        lambda m: float(m.get("duration_seconds") or m.get("durationSeconds") or 0.0)
        if isinstance(m, dict) else 0.0
    ).fillna(0.0)

    # Amount VND from metadata
    feats["amount_vnd"] = df["metadata"].apply(
        lambda m: float(m.get("amount_vnd") or m.get("amountVnd") or 0.0)
        if isinstance(m, dict) else 0.0
    ).fillna(0.0)

    return feats

def fit_isolation_forest(
    features_df: pd.DataFrame,
    contamination: Any = "auto",
    random_state: int = 42,
) -> Tuple[IsolationForest, np.ndarray, np.ndarray]:
    """
    Fit an Isolation Forest model on numerical feature columns.
    Returns (model, predictions, anomaly_scores).
    Predictions: -1 for anomaly, 1 for inlier.
    """
    numeric_df = features_df.select_dtypes(include=[np.number]).fillna(0)
    model = IsolationForest(
        contamination=contamination,
        random_state=random_state,
        n_estimators=100,
    )
    model.fit(numeric_df)
    preds = model.predict(numeric_df)
    scores = model.decision_function(numeric_df)
    return model, preds, scores
