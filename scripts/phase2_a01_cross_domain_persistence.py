"""A-01 retrospective exact-Wednesday co-occurrence/persistence, existing originals only.
Independent candidate groups, no risk score, net liquidity series, model or calendar certification.
"""
import argparse
import hashlib
import json
import math
from collections import Counter
from datetime import date
from pathlib import Path
from phase2_a01_h41_components import SERIES, dates, read_h41
from phase2_a01_real_curve_shape import parse_curve
from phase2_market_source import parse_h10

START, END = date(2024,1,3), date(2026,12,2)
HORIZONS=(1,4,13)
KEYS=(*SERIES,"real10","broadDollar")
CATEGORIES=("both","balanceSheetOnly","yieldDollarOnly","neither")
DIRECTIONS=("up","down","flat")

def direction(a,b):
    return "up" if b>a else "down" if b<a else "flat"

def aligned_rows(days,h41,real10,dollar):
    if not days or days!=dates(days[0],days[-1]):
        raise ValueError("exact consecutive Wednesday scope")
    rows=[]
    for d in days:
        row={k:h41.get(d,{}).get(k) for k in SERIES}
        row.update(real10=real10.get(d),broadDollar=dollar.get(d))
        if any(v is not None and (isinstance(v,bool) or not math.isfinite(v) or (k in SERIES and v<0) or (k=="broadDollar" and v<=0)) for k,v in row.items()):
            raise ValueError("invalid level")
        rows.append(row)
    return rows

def classified_windows(rows,w):
    """Same complete-window reference-date classification for all local studies."""
    complete=[all(v is not None for v in r.values()) for r in rows]
    for i in range(w,len(rows)):
        if not all(complete[i-w:i+1]):
            yield i,None,None
            continue
        d={k:direction(rows[i-w][k],rows[i][k]) for k in KEYS}
        balance=d["assets"]==d["securities"]=="down"
        funding=d["real10"]==d["broadDollar"]=="up"
        category="both" if balance and funding else "balanceSheetOnly" if balance else "yieldDollarOnly" if funding else "neither"
        yield i,d,category

def summarize(days,h41,real10,dollar):
    rows=aligned_rows(days,h41,real10,dollar)
    complete=[all(v is not None for v in r.values()) for r in rows]
    summaries={}
    for w in HORIZONS:
        counts=Counter();conditional={k:Counter() for k in ("treasury_general_account","reverse_repo_total")}
        signs={k:Counter() for k in KEYS}
        runs=[];run=0;eligible=0;states=[]
        for i,d,category in classified_windows(rows,w):
            if category is None:
                states.append(None)
                if run:runs.append(run);run=0
                continue
            eligible+=1
            for k,v in d.items():signs[k][v]+=1
            states.append(category);counts[category]+=1
            if category=="both":
                run+=1
                for k in conditional:conditional[k][d[k]]+=1
            elif run:runs.append(run);run=0
        if run:runs.append(run)
        terminal=run
        # Independent recount of runs by splitting category labels at every non-both/missing.
        oracle_runs=[len(x) for x in "".join("1" if x=="both" else "0" for x in states).split("0") if x]
        if runs!=oracle_runs or sum(counts.values())!=eligible or sum(runs)!=counts["both"] or any(sum(v.values())!=eligible for v in signs.values()) or any(sum(v.values())!=counts["both"] for v in conditional.values()):
            raise ValueError("partition or persistence reconciliation")
        summaries[str(w)]={"possibleWindows":max(0,len(rows)-w),"eligibleWindows":eligible,"excludedMissingWindows":max(0,len(rows)-w)-eligible,
                          "categoryCounts":{k:counts[k] for k in CATEGORIES},
                          "directionCounts":{k:{v:signs[k][v] for v in DIRECTIONS} for k in KEYS},
                          "conditionalBothOtherDirections":{k:{v:conditional[k][v] for v in DIRECTIONS} for k in conditional},
                          "bothRunCount":len(runs),"longestBothRunEndpoints":max(runs,default=0),"lastEndpointBothRunLength":terminal,
                          "lastEndpointState":states[-1] if states else None,"runPartitionReconciled":True}
    return {"first":days[0].isoformat(),"last":days[-1].isoformat(),"plannedWednesdays":len(days),
            "completeWednesdays":sum(complete),"numericCounts":{k:sum(row[k] is not None for row in rows) for k in KEYS},
            "horizons":summaries,"windowOverlap":True,"calendarVerified":False,"firstAvailabilityVerified":False,
            "sourceIdentityVerified":False,"causationVerified":False,"actualPredictivePerformance":False,"modelEligible":False}

def read_inputs(h41_path,h10_path,archive,annual2025,annual2026):
    days,h41=read_h41(h41_path,START,END)
    selected=next(p for p in parse_h10(Path(h10_path).read_bytes(),"2026-12-16") if p["sourceSeries"]=="JRXWTFB_N.B")
    dollar={date.fromisoformat(r["observationDate"]):r["value"] for r in selected["packet"]}
    points={};overlap=0
    for path,lo,hi in ((archive,"2003-01-01","2024-12-31"),(annual2025,"2025-01-01","2025-12-31"),(annual2026,"2026-01-01","2026-12-14")):
        values,_=parse_curve(Path(path).read_bytes(),lo,hi,START.isoformat(),END.isoformat())
        for d,v in values.items():
            if d in points:
                if points[d]!=v:raise ValueError("overlapping real curve conflict")
                overlap+=1
            points[d]=v
    real10={date.fromisoformat(d):v[2] for d,v in points.items()}
    return days,h41,real10,dollar,overlap

def analyze(h41_path,h10_path,archive,annual2025,annual2026):
    days,h41,real10,dollar,overlap=read_inputs(h41_path,h10_path,archive,annual2025,annual2026)
    report=summarize(days,h41,real10,dollar)
    report["sourceFiles"]=[{"filename":Path(p).name,"sha256":hashlib.sha256(Path(p).read_bytes()).hexdigest()} for p in (h41_path,h10_path,archive,annual2025,annual2026)]
    report["identicalCurveOverlap"]=overlap
    return report

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("h41_path","h10_path","archive","annual2025","annual2026"):p.add_argument(k,type=Path)
    a=p.parse_args()
    print(json.dumps(analyze(a.h41_path,a.h10_path,a.archive,a.annual2025,a.annual2026),indent=2,allow_nan=False))
