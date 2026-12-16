#!/usr/bin/env python3
"""Read-only FRED-style supplied-close audit; no network, prices or outcome values printed."""
import argparse
import csv
import json
import subprocess
from datetime import date
from decimal import Decimal
from pathlib import Path

HORIZONS = (1, 3, 5, 10, 20, 60)
EPS = Decimal("0.000000001")

def read_rows(path, ticker, start, end):
    column = {"NDX": "NASDAQ100", "SPX": "SP500"}[ticker]
    values = []
    previous = None
    with path.open(encoding="utf-8-sig", newline="") as f:
        reader = csv.DictReader(f)
        if reader.fieldnames != ["observation_date", column]:
            raise ValueError("unexpected declared FRED header")
        for r in reader:
            d = date.fromisoformat(r["observation_date"])
            if not start <= d <= end:
                continue
            if d.weekday() >= 5 or (previous is not None and d <= previous):
                raise ValueError("out-of-order, duplicate or weekend research observation")
            previous = d
            v = r[column].strip()
            value = None if v in ("", ".") else Decimal(v)
            if value is not None and (not value.is_finite() or value <= 0):
                raise ValueError("non-positive or non-finite observation")
            values.append((d, value))
    return values

def groups(rows):
    out, run, prior = [], [], None
    for d, price in rows:
        if price is None or (prior is not None and (d-prior).days > 7):
            if run:
                out.append(run)
            run = []
        if price is not None:
            run.append((d, price))
        prior = d
    if run:
        out.append(run)
    return out

def pct(a, b):
    return (a/b-1)*100

def recovery(prices):
    base = prices[0]
    decline = next((i for i, x in enumerate(prices[1:], 1) if pct(x, base) <= -3 + EPS), None)
    if decline is None:
        return {"status": "no-threshold-decline", "firstRecoveryIndex": None}
    recovered = next((i for i in range(decline+1,len(prices)) if prices[i] >= base), None)
    if recovered is None:
        return {"status": "not-recovered", "firstRecoveryIndex": None}
    return {"status": "recovered-at-end" if prices[-1] >= base else "recovered-then-below",
            "firstRecoveryIndex": recovered}

def event_anchors(group, ticker):
    """Independent fixed five-observation, +/-3%, same-direction overlap components."""
    by = {"up": [], "down": []}
    for i in range(5, len(group)):
        change = pct(group[i][1],group[i-5][1])
        if abs(change)+EPS >= 3:
            by["up" if change >= 0 else "down"].append((i-5,i))
    anchors = []
    for direction, intervals in by.items():
        last = -1
        for first, end in intervals:
            if first >= last:
                anchors.append((ticker, direction, group[end][0].isoformat()))
            last = max(last, end)
    return anchors

NODE = r"""
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
const root=process.argv[1],data=JSON.parse(fs.readFileSync(0,'utf8'));
const {splitEventRows,discoverMoves,followEvent}=await import(pathToFileURL(root+'/src/analysis/phase2-event-discovery.mjs'));
const {classifyEventFollowup}=await import(pathToFileURL(root+'/src/analysis/phase2-event-notebook.mjs'));
const events=discoverMoves(data.rows,{ticker:data.ticker,from:data.start,to:data.end,asOf:data.end,windows:[5],thresholds:[3]});
const output={anchors:events.events.map(x=>[x.ticker,x.direction,x.date]),rows:[]};
for(const g of splitEventRows(data.rows))for(let i=0;i<g.length;i++){
 const items=followEvent(g,i).map(f=>({f,path:classifyEventFollowup(g,i,f)?.eventCloseRecovery??null}));
 output.rows.push({date:g[i].date,items});
}
process.stdout.write(JSON.stringify(output));
"""

def audit(rows, ticker, start, end, root):
    data = {"ticker": ticker, "start":start.isoformat(),"end":end.isoformat(),
        "rows":[{"date":d.isoformat(),"close":float(v) if v is not None else None} for d,v in rows]}
    result=subprocess.run(["node","--input-type=module","-e",NODE,str(root.resolve())],
        input=json.dumps(data),text=True,capture_output=True,check=True)
    actual=json.loads(result.stdout)
    segments=groups(rows)
    expected_anchors=sorted(a for g in segments for a in event_anchors(g,ticker))
    actual_anchors=sorted(tuple(a) for a in actual["anchors"])
    if actual_anchors!=expected_anchors:
        raise AssertionError("event anchor mismatch")
    lookup={r["date"]:r["items"] for r in actual["rows"]}
    if len(lookup)!=len(actual["rows"]) or len(lookup)!=sum(len(g) for g in segments):
        raise AssertionError("anchor observation coverage mismatch")
    checks=completed=pending=0
    for g in segments:
        for i,(d,base) in enumerate(g):
            items=lookup[d.isoformat()]
            if len(items)!=len(HORIZONS):
                raise AssertionError("horizon count mismatch")
            for n,item in zip(HORIZONS,items,strict=True):
                f,path=item["f"],item["path"]
                if f["sessions"]!=n:
                    raise AssertionError("horizon mismatch")
                if i+n>=len(g):
                    pending+=1
                    if f["status"]!="not-observed" or any(f[k] is not None for k in ("date","returnPct","maxDrawdownPct")) or path is not None:
                        raise AssertionError("incomplete horizon returned result")
                else:
                    completed+=1
                    prices=[x[1] for x in g[i:i+n+1]]
                    max_dd=min(pct(v,max(prices[:j+1])) for j,v in enumerate(prices))
                    end_return=pct(prices[-1],base)
                    if f["status"]!="observed" or f["date"]!=g[i+n][0].isoformat() or path is None:
                        raise AssertionError("observed horizon mismatch")
                    if abs(Decimal(str(f["returnPct"]))-end_return)>Decimal("1e-8") or abs(Decimal(str(f["maxDrawdownPct"]))-max_dd)>Decimal("1e-8"):
                        raise AssertionError("decimal result mismatch")
                    expected={**recovery(prices),"ruleVersion":"event-close-recovery-v1"}
                    if expected!=path:
                        raise AssertionError("recovery classification mismatch")
                checks+=1
    return {"dated_rows":len(rows),"numeric_observations":sum(len(g) for g in segments),
        "explicit_missing":sum(v is None for _,v in rows),
        "anchor_identity_checks":len(expected_anchors),"horizon_checks":checks,
        "completed_window_checks":completed,"incomplete_window_checks":pending,
        "source_verified":False,"calendar_verified":False,"predictive_validated":False}

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("csv_path",type=Path);p.add_argument("--ticker",choices=["NDX","SPX"],required=True)
    p.add_argument("--start",type=date.fromisoformat,required=True);p.add_argument("--end",type=date.fromisoformat,required=True)
    p.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1])
    a=p.parse_args()
    if not date(2000,1,1)<=a.start<=a.end:
        p.error("research dates must be 2000+")
    rows=read_rows(a.csv_path,a.ticker,a.start,a.end)
    if not rows:
        p.error("no supplied observations in scope")
    print(json.dumps(audit(rows,a.ticker,a.start,a.end,a.root),indent=2))
if __name__=="__main__":
    main()
