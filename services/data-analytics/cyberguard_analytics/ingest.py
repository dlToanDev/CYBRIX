import json
from pathlib import Path
from typing import List, Union
import pandas as pd

def load_events(paths: List[Union[str, Path]]) -> pd.DataFrame:
    """
    Load normalized events from one or more JSONL/CSV files.
    Deduplicates by event_id, parses occurred_at to UTC datetime, and sorts chronologically.
    """
    records: list[dict] = []
    
    for p in paths:
        path = Path(p)
        if not path.exists():
            continue
            
        if path.suffix == ".csv":
            df_csv = pd.read_csv(path)
            # If metadata was serialized as JSON string, parse it
            for row in df_csv.to_dict(orient="records"):
                if isinstance(row.get("metadata"), str):
                    try:
                        row["metadata"] = json.loads(row["metadata"])
                    except Exception:
                        pass
                records.append(row)
        else:
            with open(path, "r", encoding="utf-8") as f:
                for line in f:
                    line = line.strip()
                    if not line:
                        continue
                    try:
                        records.append(json.loads(line))
                    except Exception:
                        continue

    if not records:
        return pd.DataFrame()

    df = pd.DataFrame(records)
    if "event_id" in df.columns:
        df = df.drop_duplicates(subset=["event_id"], keep="first")

    if "occurred_at" in df.columns:
        df["occurred_at"] = pd.to_datetime(df["occurred_at"], utc=True, errors="coerce")
        df = df.dropna(subset=["occurred_at"])
        df = df.sort_values(by="occurred_at").reset_index(drop=True)

    return df
