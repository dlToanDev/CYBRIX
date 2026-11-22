import pytest
from unittest.mock import MagicMock, patch
from cyberguard_analytics.publish import publish

def test_publish_candidates():
    candidates = [
        {
            "rule_id": "failed_login_burst",
            "rule_version": "1.0.0",
            "group_key": "user1|1.2.3.4",
            "window_start": "2026-11-15T08:00:00.000Z",
            "window_end": "2026-11-15T08:04:00.000Z",
            "source_event_ids": ["e1", "e2"],
            "score": 1,
            "severity": "HIGH",
            "summary": "test summary",
        }
    ]

    mock_resp = MagicMock()
    mock_resp.status_code = 201

    with patch("requests.post", return_value=mock_resp) as mock_post:
        res = publish(candidates, api_url="http://localhost:3000", token_env="MOCK_TOKEN")
        assert res["published"] == 1
        assert res["failed"] == 0
        assert mock_post.called
        call_kwargs = mock_post.call_args[1]
        assert call_kwargs["json"]["producer"] == "ANALYTICS"
        assert "Idempotency-Key" in call_kwargs["headers"]
