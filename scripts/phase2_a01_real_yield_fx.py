"""A-01 existing local Treasury real yield and FRB H.10 broad dollar observations.
Read-only descriptive change comparison; no collection, market returns, causal, model, or trading inference.
"""
import argparse
import datetime as dt
import json
import math
import statistics
from pathlib import Path
from collections import Counter, defaultdict
from phase2_direct_csv import need, observation
from phase2_market_source import parse_h10
from phase2_a01_real_curve_shape import parse_curve

START, END = "2024-01-01", "2026-12-04"
BROAD = "JRXWTFB_N.B"
DIRECTIONS = ("up", "flat", "down")

def sign(v):
    return "up" if v > 0 else "down" if v < 0 else "flat"

def summarize(real10, fx, start=START, end=END):
    need(start == observation(start, "day") and end == observation(end, "day") and "2000-01-01" <= start <= end, "research scope")
    for values in (real10, fx):
        need(isinstance(values, dict), "series map")
        for date, v in values.items():
            need(date == observation(date, "day") and (v is None or not isinstance(v, bool) and math.isfinite(v)), "invalid input observation")
    need(all(v is None or v > 0 for v in fx.values()), "positive broad-dollar index")
    planned = sorted({d for d in set(real10) | set(fx) if start <= d <= end})
    valid = {d for d in planned if real10.get(d) is not None and fx.get(d) is not None}
    need(bool(valid), "no common numeric observations")
    counts, xs, ys, bins = Counter(), [], [], defaultdict(list)
    for a, b in zip(planned, planned[1:]):
        if a not in valid or b not in valid:
            counts["missing"] += 1
            continue
        if (dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days > 3:
            counts["gap"] += 1
            continue
        dy = float(real10[b] - real10[a])
        change = 100 * math.log(fx[b] / fx[a])
        xs.append(dy)
        ys.append(change)
        counts[(sign(dy), sign(change))] += 1
        bins[sign(dy)].append(change)
    try:
        corr = round(statistics.correlation(xs, ys), 6)
    except statistics.StatisticsError:
        corr = None
    result = {
        "scope": [start, end], "unionDates": len(planned), "commonNumeric": len(valid),
        "firstCommon": min(valid), "lastCommon": max(valid), "pairs": len(xs),
        "excludedMissingPairs": counts["missing"], "excludedGapPairs": counts["gap"],
        "pearson": corr,
        "jointSigns": {a: {b: counts[(a,b)] for b in DIRECTIONS} for a in DIRECTIONS},
        "medianDollarLogChangePct": {k: round(statistics.median(bins[k]), 6) if bins[k] else None for k in DIRECTIONS},
        "sourceIdentityIndependentlyVerified": False, "calendarVerified": False,
        "actualPredictivePerformance": False, "noRowsWritten": True
    }
    need(len(planned)-1 == result["pairs"] + result["excludedMissingPairs"] + result["excludedGapPairs"], "pair reconciliation")
    need(sum(sum(v.values()) for v in result["jointSigns"].values()) == result["pairs"], "sign reconciliation")
    return result

def analyze(archive, annual2025, annual2026, fx_zip):
    merged, overlap = {}, 0
    for p, lo, hi in ((archive,"2003-01-01","2024-12-31"),(annual2025,"2025-01-01","2025-12-31"),(annual2026,"2026-01-01","2026-12-14")):
        points, _ = parse_curve(Path(p).read_bytes(),lo,hi,START,END)
        for d,v in points.items():
            if d in merged:
                need(merged[d] == v, "overlap conflict")
                overlap += 1
            merged[d] = v
    parsed = parse_h10(Path(fx_zip).read_bytes(),"2026-12-16")
    source = next(x for x in parsed if x["sourceSeries"] == BROAD)
    need(source["unit"] == "index", "broad-dollar unit")
    fx = {r["observationDate"]:r["value"] for r in source["packet"] if START <= r["observationDate"] <= END}
    out = summarize({d:v[2] for d,v in merged.items()}, fx)
    out["realCurveIdenticalOverlap"] = overlap
    return out

if __name__ == "__main__":
    p=argparse.ArgumentParser(description=__doc__)
    for key in ("archive","annual2025","annual2026","fx_zip"):
        p.add_argument(key, type=Path)
    a=p.parse_args()
    print(json.dumps(analyze(a.archive,a.annual2025,a.annual2026,a.fx_zip), indent=2, allow_nan=False))
