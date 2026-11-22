import argparse
import json
from pathlib import Path
import pandas as pd
from cyberguard_analytics.synthetic import generate
from cyberguard_analytics.ingest import load_events
from cyberguard_analytics.quality import quality_report
from cyberguard_analytics.rules import load_rules, run_all
from cyberguard_analytics.publish import publish

def main():
    parser = argparse.ArgumentParser(description="CyberGuard Data Analytics CLI")
    subparsers = parser.add_subparsers(dest="subcommand", required=True)

    # synth
    p_synth = subparsers.add_parser("synth", help="Generate synthetic labeled dataset")
    p_synth.add_argument("--seed", type=int, default=42, help="Random seed")
    p_synth.add_argument("--days", type=int, default=7, help="Number of days")
    p_synth.add_argument("--start", type=str, default="2026-11-15", help="Start date (YYYY-MM-DD)")
    p_synth.add_argument("--n-target", type=int, default=1000, help="Target number of events")
    p_synth.add_argument(
        "--output-events",
        type=str,
        default="datasets/synthetic/events.jsonl",
        help="Path to write JSONL events",
    )
    p_synth.add_argument(
        "--output-labels",
        type=str,
        default="datasets/synthetic/labels.csv",
        help="Path to write CSV labels",
    )

    # quality
    p_qual = subparsers.add_parser("quality", help="Assess data quality of event logs")
    p_qual.add_argument(
        "--input",
        type=str,
        default="datasets/synthetic/events.jsonl",
        help="Path to input events JSONL or CSV",
    )
    p_qual.add_argument(
        "--output",
        type=str,
        default="docs/subjects/03-data-analytics/results/quality.json",
        help="Path to write quality report JSON",
    )

    # run
    p_run = subparsers.add_parser("run", help="Run detection pipeline on events")
    p_run.add_argument("--input", type=str, default="datasets/synthetic/events.jsonl", help="Input events file")
    p_run.add_argument("--rules", type=str, default=None, help="Path to rules.json")
    p_run.add_argument("--publish", action="store_true", help="Publish detected anomalies to API")
    p_run.add_argument("--api", type=str, default="http://localhost:3000", help="API base URL")

    args = parser.parse_args()

    if args.subcommand == "synth":
        events_df, labels_df = generate(
            seed=args.seed,
            days=args.days,
            start=args.start,
            n_target=args.n_target,
        )
        out_ev = Path(args.output_events)
        out_lb = Path(args.output_labels)
        out_ev.parent.mkdir(parents=True, exist_ok=True)
        out_lb.parent.mkdir(parents=True, exist_ok=True)

        with open(out_ev, "w", encoding="utf-8") as f:
            for record in events_df.to_dict(orient="records"):
                # Clean NaN float values
                clean = {k: v for k, v in record.items() if not (isinstance(v, float) and pd.isna(v))}
                f.write(json.dumps(clean, ensure_ascii=False) + "\n")

        labels_df.to_csv(out_lb, index=False)
        print(f"Generated {len(events_df)} events -> {out_ev}")
        print(f"Generated {len(labels_df)} labels -> {out_lb}")

    elif args.subcommand == "quality":
        events_df = load_events([args.input])
        report, _ = quality_report(events_df, output_path=args.output)
        print(f"Quality report generated -> {args.output}")
        print(json.dumps(report, indent=2))

    elif args.subcommand == "run":
        events_df = load_events([args.input])
        rules_cfg = load_rules(args.rules)
        candidates = run_all(events_df, rules_cfg)
        print(f"Detected {len(candidates)} candidates.")
        if args.publish:
            res = publish(candidates, api_url=args.api)
            print(f"Published to {args.api}: {res}")

if __name__ == "__main__":
    main()
