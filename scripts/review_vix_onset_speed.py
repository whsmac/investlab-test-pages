"""Offline VIX onset speed and persistence comparison; no predictive or live use."""
import argparse
import csv
import json
from datetime import date, datetime
from scripts.review_vix_intraday_persistence import review


def compare(rows, threshold=25, jump=3):
    groups = {k: {"onsets": 0, "eligible": 0, "persistent_3": 0, "right_censored": 0}
              for k in ("jump_ge_3", "jump_lt_3")}
    for i in range(1, len(rows)):
        previous, current = rows[i-1][1], rows[i][1]
        if not previous < threshold <= current:
            continue
        g = groups["jump_ge_3" if current - previous >= jump else "jump_lt_3"]
        g["onsets"] += 1
        if i + 2 >= len(rows):
            g["right_censored"] += 1
            continue
        g["eligible"] += 1
        g["persistent_3"] += int(all(c >= threshold for _, c in rows[i:i+3]))
    return groups


def analyze(path, start, end, sessions):
    gate = review(path, start, end)
    if gate["status"] != "descriptive-only":
        raise ValueError("invalid or empty OHLC scope")
    with open(path, encoding="utf-8-sig", newline="") as f:
        rows = [(d, float(row["CLOSE"])) for row in csv.DictReader(f)
                if start <= (d := datetime.strptime(row["DATE"], "%m/%d/%Y").date()) <= end]
    sessions = set(sessions)
    if not sessions or any(not start <= d <= end for d in sessions):
        raise ValueError("invalid comparison calendar scope")
    observed = {d for d, _ in rows}
    aligned = [r for r in rows if r[0] in sessions]
    missing = sessions - observed
    return {"raw_count": len(rows), "aligned_count": len(aligned), "extra_count": len(observed-sessions),
            "missing_count": len(missing), "threshold": 25, "jump_points": 3,
            "raw": compare(rows), "aligned": None if missing else compare(aligned),
            "calendar_verified": False, "model_eligible": False, "actual_alerts_enabled": False}


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("path")
    p.add_argument("--start", required=True, type=date.fromisoformat)
    p.add_argument("--end", required=True, type=date.fromisoformat)
    a = p.parse_args()
    import exchange_calendars as xc
    calendar = xc.get_calendar("XNYS", start=a.start.isoformat(), end=a.end.isoformat())
    result = analyze(a.path, a.start, a.end, [d.date() for d in calendar.sessions])
    result["comparison_calendar"] = "XNYS exchange_calendars " + xc.__version__
    print(json.dumps(result, indent=2))
