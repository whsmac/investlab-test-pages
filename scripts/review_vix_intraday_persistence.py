"""Local, descriptive VIX OHLC review. Never downloads, publishes or enables a model."""
import argparse
import csv
import json
import math
from datetime import date, datetime

THRESHOLDS = (20, 25, 30)

def review(path, start, end):
    if not date(2000, 1, 1) <= start <= end:
        raise ValueError("research scope must start in 2000 or later")
    rows = []
    invalid = []
    previous = None
    with open(path, encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        if reader.fieldnames != ["DATE", "OPEN", "HIGH", "LOW", "CLOSE"]:
            raise ValueError("unexpected OHLC header")
        for row in reader:
            d = datetime.strptime(row["DATE"], "%m/%d/%Y").date()
            if previous is not None and d <= previous:
                raise ValueError("duplicate or out-of-order date")
            previous = d
            if not start <= d <= end:
                continue
            try:
                o, h, l, c = (float(row[k]) for k in ("OPEN", "HIGH", "LOW", "CLOSE"))
                if not all(math.isfinite(x) and x > 0 for x in (o, h, l, c)) or l > min(o, c) or h < max(o, c):
                    raise ValueError("OHLC bounds")
                rows.append((d, h, c))
            except (ValueError, TypeError):
                invalid.append(d.isoformat())
    result = {"requested_start": start.isoformat(), "requested_end": end.isoformat(),
              "valid_rows": len(rows), "invalid_dates": invalid, "calendar_verified": False,
              "unit": "VIX index points", "retrospective": True, "model_eligible": False,
              "actual_alerts_enabled": False, "thresholds": []}
    if invalid or not rows:
        result["status"] = "withheld-invalid-or-empty-scope"
        return result
    result.update(status="descriptive-only", first=rows[0][0].isoformat(), last=rows[-1][0].isoformat())
    for threshold in THRESHOLDS:
        high_days = sum(h >= threshold for _, h, _ in rows)
        close_days = sum(c >= threshold for _, _, c in rows)
        complete = []
        run = 0
        left_censored = False
        for i, (_, _, c) in enumerate(rows):
            if c >= threshold:
                run += 1
            elif run:
                if i == run:
                    left_censored = True
                else:
                    complete.append(run)
                run = 0
        # A run spanning the entire sample is censored at both ends.
        if run == len(rows):
            left_censored = True
        result["thresholds"].append({
            "threshold": threshold, "high_days": high_days, "close_days": close_days,
            "high_only_days": high_days - close_days,
            "complete_close_episodes": len(complete),
            "complete_episodes_at_least_3_observations": sum(n >= 3 for n in complete),
            "complete_episodes_at_least_5_observations": sum(n >= 5 for n in complete),
            "max_complete_observations": max(complete, default=None),
            "left_censored": left_censored, "right_censored_observations": run
        })
    return result

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("path")
    parser.add_argument("--start", type=date.fromisoformat, required=True)
    parser.add_argument("--end", type=date.fromisoformat, required=True)
    args = parser.parse_args()
    print(json.dumps(review(args.path, args.start, args.end), ensure_ascii=False, indent=2))
