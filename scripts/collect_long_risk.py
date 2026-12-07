"""Isolated long-horizon research. No DB, alerts, or prospective-model writes."""
import argparse
import csv
import io
import json
import math
import urllib.parse
import urllib.request
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

# Public-source collection candidates; raw source data never uploaded by CI.
CATALOG = {
    "M2SL": ("liquidity", "monthly", "billions USD", "yoy"),
    "CPIAUCSL": ("inflation", "monthly", "index", "yoy"),
    "GDP": ("economy", "quarterly", "billions USD annual rate", "yoy"),
    "CP": ("earnings", "quarterly", "billions USD annual rate", "yoy"),
    "WALCL": ("liquidity", "weekly", "millions USD", "level"),
    "FEDFUNDS": ("rates", "monthly", "percent", "level"),
    "DGS10": ("rates", "daily", "percent", "level"),
    "T10Y2Y": ("rates", "daily", "percentage points", "level"),
    "DFII10": ("rates", "daily", "percent", "level"),
    "BAA10Y": ("credit", "daily", "percentage points", "level"),
    "NFCI": ("financial_conditions", "weekly", "index", "level"),
    "VIXCLS": ("volatility", "daily", "index", "level"),
    "DRTSCILM": ("credit", "quarterly", "percent net tightening", "level"),
    "BAMLH0A0HYM2": ("credit", "daily", "percentage points", "level"),
}
THRESHOLDS = (10, 15, 20, 30, 40)

def parse_fred(raw, series, cutoff):
    reader = csv.DictReader(io.StringIO(raw.lstrip("\ufeff")))
    if reader.fieldnames not in (["observation_date", series], ["DATE", series]):
        raise ValueError("unexpected CSV header or series")
    rows = {}
    missing = 0
    for row in reader:
        if None in row or None in row.values():
            raise ValueError("malformed CSV row")
        d = date.fromisoformat(row[reader.fieldnames[0]])
        if d > cutoff or d in rows:
            raise ValueError("future or duplicate observation")
        val = row[series].strip()
        if val in ("", "."):
            rows[d] = None
            missing += 1
            continue
        v = float(val)
        if not math.isfinite(v):
            raise ValueError("nonfinite observation")
        rows[d] = v
    valid = [(d, v) for d, v in sorted(rows.items()) if v is not None]
    if not valid:
        raise ValueError("no numeric observations")
    return valid, missing

def fred_download(series, cutoff):
    url = "https://fred.stlouisfed.org/graph/fredgraph.csv?" + urllib.parse.urlencode(
        {"id": series, "cosd": "1970-01-01", "coed": cutoff.isoformat()})
    req = urllib.request.Request(url, headers={"User-Agent": "INVESTLAB-TEST research/1.0", "Accept": "text/csv"})
    with urllib.request.urlopen(req, timeout=12) as resp:
        raw = resp.read(4_000_001)
    if len(raw) > 4_000_000:
        raise ValueError("response too large")
    return raw.decode("utf-8-sig")

def transform(rows, kind):
    if kind == "level":
        return rows
    by_month = {(d.year, d.month): v for d, v in rows}
    return [(d, 100 * (v / by_month[d.year - 1, d.month] - 1))
            for d, v in rows if by_month.get((d.year - 1, d.month), 0) > 0]

def snapshot(series, rows, retrieved_at):
    domain, frequency, unit, kind = CATALOG[series]
    values = transform(rows, kind)
    base = {"signal_id": series + "_" + kind, "series_id": series,
            "risk_domain": domain, "frequency": frequency,
            "source_url": "https://fred.stlouisfed.org/series/" + series,
            "evidence_type": "latest_vintage_descriptive_only",
            "retrieved_at": retrieved_at, "published_at": None,
            "first_available_at": None, "data_vintage": None,
            "backtest_eligible": False, "alert_eligible": False,
            "unit": "percent year-on-year" if kind == "yoy" else unit}
    if not values:
        return dict(base, status="insufficient", missing_reason="missing exact year-ago observation")
    d, v = values[-1]
    prior = [x for dt, x in values[:-1] if dt >= d - timedelta(days=365 * 5 + 2)]
    minimum = {"daily": 252, "weekly": 52, "monthly": 36, "quarterly": 12}[frequency]
    if len(prior) < minimum:
        return dict(base, observed_at=d.isoformat(), value=v, status="insufficient",
                    baseline_count=len(prior), missing_reason="insufficient trailing baseline")
    p = 100 * (sum(x < v for x in prior) + .5 * sum(x == v for x in prior)) / len(prior)
    return dict(base, observed_at=d.isoformat(), value=v, status="descriptive",
                baseline_count=len(prior), percentile=round(p, 2),
                tail="upper" if p >= 90 else "lower" if p <= 10 else "middle",
                missing_reason=None)

def drawdown_episodes(rows):
    """10% trigger; close episode on recovery to peak or 20% rebound from trough.
    Threshold dates are recorded only when crossed. Trough/recovery are retrospective labels.
    Input must be one validated continuous trading-session segment."""
    if not rows:
        return []
    out = []
    peak = rows[0]
    active = None
    previous = None
    for d, v in rows:
        if not math.isfinite(v) or v <= 0 or (previous is not None and d <= previous):
            raise ValueError("invalid price chronology")
        previous = d
        if active is None and v >= peak[1]:
            peak = (d, v)
        dd = 100 * (1 - v / peak[1])
        if active is None and dd + 1e-9 >= THRESHOLDS[0]:
            active = {"peak_date": peak[0].isoformat(), "peak_close": peak[1],
                      "trigger_date": d.isoformat(), "trough_date": d.isoformat(),
                      "trough_close": v, "threshold_first_dates": {},
                      "label_type": "retrospective_not_feature"}
        if active is None:
            continue
        if v < active["trough_close"]:
            active.update(trough_close=v, trough_date=d.isoformat())
        for t in THRESHOLDS:
            if dd + 1e-9 >= t:
                active["threshold_first_dates"].setdefault(str(t), d.isoformat())
        if v >= peak[1] or v >= active["trough_close"] * 1.2 - 1e-9:
            active.update(confirmation_date=d.isoformat(), right_censored=False)
            active["max_drawdown_pct"] = round(100 * (1 - active["trough_close"] / peak[1]), 4)
            out.append(active)
            active = None
            peak = (d, v)
    if active:
        active.update(confirmation_date=None, right_censored=True)
        active["max_drawdown_pct"] = round(100 * (1 - active["trough_close"] / peak[1]), 4)
        out.append(active)
    return out

def collect_indices(cutoff, macro=None, current_prices=None):
    from scripts.long_risk_comparison import analyze_segment
    from scripts.collect_pattern_history import fetch, validate_chart, calendar_sessions
    results = {}
    sessions = calendar_sessions(date(1985, 1, 1), cutoff)
    end = max(sessions)
    for key in ("NDX", "SPX"):
        segments = []
        failures = []
        combined = []
        # Existing validator caps 6000 rows. 14-year windows stay under that limit.
        start = date(1985, 1, 1)
        while start <= end:
            stop = min(date(start.year + 14, 1, 1) - timedelta(days=1), end)
            try:
                checked = validate_chart(fetch(key, start, stop), key, start, stop, sessions)
                rows = [(date.fromisoformat(r["date"]), r["close"]) for r in checked["rows"]]
                if combined and rows[0][0] != min(d for d in sessions if d > combined[-1][0]):
                    segments.append(combined)
                    combined = []
                combined.extend(rows)
            except (ValueError, KeyError, TypeError, OverflowError, OSError, AttributeError) as exc:
                if combined:
                    segments.append(combined)
                    combined = []
                failures.append({"from": start.isoformat(), "to": stop.isoformat(), "reason": str(exc)[:180]})
                if getattr(exc, "code", None) == 429:
                    failures.append({"from": (stop+timedelta(days=1)).isoformat(), "to": end.isoformat(),
                                     "reason": "remaining requests skipped after rate limit"})
                    break
            start = stop + timedelta(days=1)
        if combined:
            segments.append(combined)
        if current_prices is not None and segments and segments[-1][-1][0] == end:
            current_prices[key] = segments[-1]
        results[key] = {"status": "partial" if segments and failures else "ok" if segments else "unavailable",
                        "source": "Yahoo Finance unofficial chart endpoint; XNYS session proxy",
                        "requested_from": "1985-01-01", "requested_to": end.isoformat(),
                        "failures": failures,
                        "segments": [{"first": s[0][0].isoformat(), "last": s[-1][0].isoformat(),
                                      "count": len(s), "episodes": drawdown_episodes(s),
                                      "comparison": analyze_segment(s, drawdown_episodes(s), macro or {}, CATALOG, transform)}
                                     for s in segments]}
        print(key, results[key]["status"], [(x["first"], x["last"], x["count"]) for x in results[key]["segments"]], flush=True)
    return results

def collect(output, download=fred_download, now=None, include_indices=True, monitor_output=None, prior_monitor=None):
    now = now or datetime.now(timezone.utc)
    cutoff = now.date() - timedelta(days=1)
    stamp = now.isoformat()
    coverage = {}
    macro = {}
    snapshots = []
    limited = False
    for series, (domain, frequency, unit, kind) in CATALOG.items():
        meta = {"source_url": "https://fred.stlouisfed.org/series/" + series,
                "domain": domain, "frequency": frequency, "unit": unit}
        try:
            if limited:
                raise ValueError("skipped after source rate limit")
            rows, missing = parse_fred(download(series, cutoff), series, cutoff)
            coverage[series] = dict(meta, status="ok", first=rows[0][0].isoformat(),
                                    last=rows[-1][0].isoformat(), count=len(rows), missing_rows=missing)
            snapshots.append(snapshot(series, rows, stamp))
            macro[series] = rows
        except (ValueError, KeyError, TypeError, OverflowError, OSError) as exc:
            limited |= getattr(exc, "code", None) == 429
            coverage[series] = dict(meta, status="unavailable", reason=str(exc)[:180])
        print(series, coverage[series]["status"], coverage[series].get("count"), flush=True)
    current_prices = {}
    report = {"format": "INVESTLAB_LONG_RISK_RESEARCH_V1", "retrieved_at": stamp,
              "cutoff_observation_date": cutoff.isoformat(), "database_writes": 0,
              "actual_alerts_enabled": False, "backtest_eligible": False,
              "coverage": coverage, "snapshots": snapshots,
              "indices": collect_indices(cutoff, macro, current_prices) if include_indices else {},
              "notes": ["Latest-vintage observations are not point-in-time history.",
                        "Observation date is not publication date. No imputation.",
                        "Descriptive percentile tails are not risk classifications.",
                        "Episodes are retrospective labels, not predictions.",
                        "Separate descriptive comparison uses observation dates only, not an as-of join. No predictive validation."]}
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, ensure_ascii=False, allow_nan=False, indent=2)+"\n", encoding="utf-8")
    if monitor_output is not None:
        from scripts.long_risk_monitor import run_from_data
        monitor = run_from_data(macro,current_prices,CATALOG,transform,cutoff,stamp,prior_monitor)
        monitor_output.parent.mkdir(parents=True,exist_ok=True)
        monitor_output.write_text(json.dumps(monitor,ensure_ascii=False,allow_nan=False,indent=2)+"\n",encoding="utf-8")
    return report

if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--output", type=Path, required=True)
    p.add_argument("--macro-only", action="store_true")
    p.add_argument("--monitor-output",type=Path)
    p.add_argument("--prior-monitor",type=Path)
    args = p.parse_args()
    prior = json.loads(args.prior_monitor.read_text(encoding="utf-8")) if args.prior_monitor else None
    collect(args.output, include_indices=not args.macro_only, monitor_output=args.monitor_output,prior_monitor=prior)
