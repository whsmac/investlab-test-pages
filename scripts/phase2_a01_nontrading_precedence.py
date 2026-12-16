"""A-01, NDX-only date precedence audit. No network, raw data output or file writes."""
import argparse
import bisect
import csv
import datetime as dt
import json
from collections import Counter
from decimal import Decimal, InvalidOperation
from pathlib import Path
from zoneinfo import ZoneInfo

NY = ZoneInfo("America/New_York")
FLOOR = dt.date(2000, 1, 1)
DAY = dt.timedelta(days=1)

def require(condition, message):
    if not condition:
        raise ValueError(message)

def day(value):
    require(isinstance(value, str), "date must be text")
    result = dt.date.fromisoformat(value)
    require(result.isoformat() == value, "canonical ISO date required")
    return result

def read_ndx(file, start, stop):
    """Retain only presence/absence (not price) in the approved scope."""
    rows = csv.reader(file)
    require(next(rows, None) == ["observation_date", "NASDAQ100"], "NDX CSV header")
    states = {}
    last = None
    for row in rows:
        require(len(row) == 2, "CSV row shape")
        d = day(row[0])
        if not start <= d <= stop:
            continue
        require(last is None or d > last, "duplicate/unordered in-scope date")
        last = d
        v = row[1].strip()
        if v in ("", "."):
            states[d] = False
            continue
        try:
            parsed = Decimal(v)
        except InvalidOperation:
            raise ValueError("invalid numeric observation") from None
        require(parsed.is_finite() and parsed > 0 and d.weekday() < 5, "invalid numeric observation or weekend price")
        states[d] = True
    require(states and any(states.values()), "no numeric observations in scope")
    return states

def classification(d, states, checkpoints):
    present = states.get(d) is True
    checkpoint = checkpoints.get(d)
    if (checkpoint == "closed" and present) or (checkpoint == "session" and not present):
        return "checkpoint-conflict"
    if present:
        return "observed"
    if d.weekday() >= 5:
        return "weekend"
    if checkpoint == "closed":
        return "declared-closure"
    return "explicit-missing" if d in states else "absent-weekday"

def audit(states, checkpoints, events, start, stop):
    require(FLOOR <= start <= stop and (stop-start).days <= 3*366, "2000+ bounded three-year study")
    require(all(start <= d <= stop and type(v) is bool for d,v in states.items()), "observation scope")
    require(all(d.weekday() < 5 for d,v in states.items() if v), "weekend observations prohibited")
    require(all(isinstance(d,dt.date) and v in {"closed","session"} for d,v in checkpoints.items()), "checkpoint schema")
    require(all(isinstance(d,dt.date) for d in events), "event date schema")
    observed = sorted(d for d,v in states.items() if v)
    require(observed, "no numeric observations")
    classifications = {start+i*DAY: classification(start+i*DAY,states,checkpoints) for i in range((stop-start).days+1)}
    counts = Counter(classifications.values())
    brackets = Counter()
    gaps = Counter()
    event_counts = Counter()
    checked = 0
    for d,kind in classifications.items():
        lo, hi = bisect.bisect_left(observed,d),bisect.bisect_right(observed,d)
        previous = observed[lo-1] if lo else None
        following = observed[hi] if hi < len(observed) else None
        # Independent exhaustive selection confirms bisect never uses current or later data as prior.
        require(previous == max((p for p in observed if p<d),default=None) and following == min((p for p in observed if p>d),default=None), "strict precedence reconciliation")
        checked += 1
        if kind in {"observed","checkpoint-conflict"}:
            continue
        if previous is None or following is None:
            brackets[kind+":boundary"] += 1
            continue
        if (following-previous).days > 7:
            brackets[kind+":wide-gap"] += 1
            continue
        uncertain = any(classifications[previous+i*DAY] in {"explicit-missing","absent-weekday","checkpoint-conflict"} for i in range(1,(following-previous).days))
        state = "unresolved-gap" if uncertain else "bounded"
        brackets[kind+":"+state] += 1
        gaps[str((following-previous).days)] += 1
    for d in events:
        event_counts[classifications[d] if start <= d <= stop else "outside-study"] += 1
    # No raw dates, source values, price changes, per-event rows or calendar certification.
    return {"calendarDays":len(classifications),"inputRows":len(states),"numericRows":len(observed),
            "dateClasses":dict(sorted(counts.items())),"nonobservationBrackets":dict(sorted(brackets.items())),
            "observedBracketSpanDays":dict(sorted(gaps.items())),"eventDateClasses":dict(sorted(event_counts.items())),
            "strictDateReconciliations":checked,"calendarVerified":False,"firstAvailableVerified":False,
            "predictionEligible":False,"modelEligible":False,"requests":0,"databaseWrites":0}

def read_checkpoints(packet):
    require(packet.get("format") == "INVESTLAB_INDEX_SOURCE_CALENDAR_EVIDENCE_V1" and packet.get("calendarVerified") is False, "checkpoint gate")
    result = {}
    for row in packet["checkpoints"]:
        d = day(row["date"])
        if row["exchange"] != "NASDAQ":
            continue # NYSE observation is not proof of NASDAQ session.
        require(row["expected"] in {"closed","session"} and d not in result, "duplicate/invalid checkpoint")
        result[d] = row["expected"]
    return result

def read_event_dates(policy, macro):
    require(policy.get("format")=="INVESTLAB_FOMC_SOURCE_SAMPLES_V1" and policy.get("firstAvailableIndependentlyVerified") is False and policy.get("historyComplete") is False and policy.get("modelEligible") is False, "policy gate")
    require(macro.get("format")=="INVESTLAB_MACRO_RELEASE_SAMPLES_V1" and macro.get("firstAvailableVerified") is False and macro.get("historyComplete") is False and macro.get("modelEligible") is False, "macro gate")
    dates=[]
    seen=set()
    for records, kind in ((policy["records"],"fomc"),(macro["records"],None)):
        for row in records:
            stamp=dt.datetime.fromisoformat(row["publishedAt"])
            require(stamp.tzinfo is not None,"offset required")
            key=(kind or row["kind"],stamp)
            require(key not in seen,"duplicate event")
            seen.add(key)
            dates.append(stamp.astimezone(NY).date())
    return dates

def main():
    p=argparse.ArgumentParser(description=__doc__)
    for arg in ("ndx","checkpoints","policy","macro"):
        p.add_argument("--"+arg,type=Path,required=True)
    p.add_argument("--start",required=True);p.add_argument("--end",required=True)
    a=p.parse_args();start=day(a.start);stop=day(a.end)
    require(FLOOR<=start<=stop and (stop-start).days<=3*366,"2000+ bounded three-year study")
    with a.ndx.open(encoding="utf-8-sig",newline="") as f:
        states=read_ndx(f,start,stop)
    load=lambda p:json.loads(p.read_text(encoding="utf-8"))
    print(json.dumps(audit(states,read_checkpoints(load(a.checkpoints)),read_event_dates(load(a.policy),load(a.macro)),start,stop),indent=2))

if __name__=="__main__":
    main()
