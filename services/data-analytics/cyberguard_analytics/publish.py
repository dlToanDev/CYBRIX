import hashlib
import os
from typing import Any
import requests

def make_candidate_key(c: dict[str, Any]) -> str:
    raw = f"{c['rule_id']}\0{c['group_key']}\0{c['window_start']}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()

def publish(
    candidates: list[dict[str, Any]],
    api_url: str,
    token_env: str = "CG_ANALYTICS_TOKEN",
    timeout: float = 5.0,
) -> dict[str, int]:
    """
    Publish detected anomaly candidates to the CyberGuard internal API.
    """
    token = os.environ.get(token_env) or os.environ.get("CG_WORKER_TOKEN") or ""
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {token}",
    }

    url = f"{api_url.rstrip('/')}/api/v1/internal/anomalies"
    published = 0
    skipped = 0
    failed = 0

    for c in candidates:
        payload = {**c, "producer": "ANALYTICS"}
        key = make_candidate_key(c)
        req_headers = {**headers, "Idempotency-Key": key}

        try:
            resp = requests.post(url, json=payload, headers=req_headers, timeout=timeout)
            if resp.status_code in (200, 201):
                published += 1
            elif resp.status_code == 409:
                skipped += 1
            else:
                failed += 1
        except Exception:
            failed += 1

    return {"published": published, "skipped": skipped, "failed": failed}
