import numpy as np
import pandas as pd
import pytest
from cyberguard_analytics.ml import fit_isolation_forest, extract_event_features
from cyberguard_analytics.ingest import load_events

def test_extract_event_features():
    events = load_events(["datasets/synthetic/events.jsonl"])
    feats = extract_event_features(events)
    assert not feats.empty
    assert "hour" in feats.columns
    assert "is_weekend" in feats.columns
    assert len(feats) == len(events)

def test_fit_isolation_forest_deterministic():
    events = load_events(["datasets/synthetic/events.jsonl"])
    feats = extract_event_features(events)
    numeric_cols = feats.select_dtypes(include=[np.number]).columns
    
    model1, preds1, scores1 = fit_isolation_forest(feats[numeric_cols], random_state=42)
    model2, preds2, scores2 = fit_isolation_forest(feats[numeric_cols], random_state=42)

    np.testing.assert_array_equal(preds1, preds2)
    np.testing.assert_array_almost_equal(scores1, scores2)
    assert set(preds1).issubset({-1, 1})
