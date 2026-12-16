"""A-01 retrospective H.4.1 balance-sheet and Treasury 10-year real yield co-movement.
Existing local files only. Exact Wednesday reference dates, never infer publication or causal effects.
"""
import argparse
import hashlib
import json
import math
import statistics
from datetime import date
from pathlib import Path
from phase2_a01_h41_components import SERIES, dates, read_h41
from phase2_a01_real_curve_shape import parse_curve

START, END = date(2024,1,3), date(2026,12,9)

def sign(x):
    return "up" if x>0 else "down" if x<0 else "flat"

def summarize(days,h41,real10):
    if not days or days!=dates(days[0],days[-1]):
        raise ValueError("exact Wednesday schedule from 2000 required")
    for d in days:
        for k,v in h41.get(d,{}).items():
            if k not in SERIES or v is not None and (isinstance(v,bool) or not math.isfinite(v) or v<0):
                raise ValueError("invalid H41 component")
        v=real10.get(d)
        if v is not None and (isinstance(v,bool) or not math.isfinite(v)):
            raise ValueError("invalid 10Y real yield")
    report={}
    for key in SERIES:
        valid=lambda d:h41.get(d,{}).get(key) is not None and real10.get(d) is not None
        paired=[]
        counts={s:{r:0 for r in ("up","down","flat")} for s in ("up","down","flat")}
        for a,b in zip(days,days[1:]):
            if not valid(a) or not valid(b):
                continue
            x=float(h41[b][key]-h41[a][key])
            y=float(real10[b]-real10[a])
            paired.append((x,y));counts[sign(x)][sign(y)]+=1
        try:
            pearson=round(statistics.correlation([x for x,y in paired],[y for x,y in paired]),6)
        except statistics.StatisticsError:
            pearson=None
        report[key]={"h41NumericWednesdays":sum(h41.get(d,{}).get(key) is not None for d in days),
                     "jointNumericWednesdays":sum(valid(d) for d in days),
                     "adjacentPairs":len(paired),"excludedAdjacentPairs":len(days)-1-len(paired),
                     "pearson":pearson,"directionPartitions":counts}
    return {"start":days[0].isoformat(),"end":days[-1].isoformat(),"plannedWednesdays":len(days),
            "realYieldNumericWednesdays":sum(real10.get(d) is not None for d in days),
            "realYieldMissingWednesdays":sum(real10.get(d) is None for d in days),
            "comparison":report,"unitH41":"USD millions (Wednesday level change)",
            "unitRealYield":"10-year Treasury real par-yield change in basis points",
            "reverseRepoDefinition":"total reverse repurchase agreements, not overnight facility",
            "sourceIdentityVerified":False,"calendarVerified":False,"firstAvailabilityVerified":False,
            "causationVerified":False,"actualPredictivePerformance":False,"modelEligible":False}

def analyze(h41_path,archive,annual2025,annual2026):
    days,h41=read_h41(h41_path,START,END)
    merged={};sources=[];overlap=0
    for path,lo,hi in ((archive,"2003-01-01","2024-12-31"),(annual2025,"2025-01-01","2025-12-31"),(annual2026,"2026-01-01","2026-12-14")):
        raw=Path(path).read_bytes()
        values,meta=parse_curve(raw,lo,hi,START.isoformat(),END.isoformat())
        sources.append({"filename":Path(path).name,"sha256":meta["sha256"]})
        for d,v in values.items():
            if d in merged:
                if merged[d]!=v:raise ValueError("conflicting overlapping real curve observations")
                overlap+=1
            merged[d]=v
    real10={date.fromisoformat(d):v[2] for d,v in merged.items()}
    result=summarize(days,h41,real10)
    result["sourceFiles"]=[{"filename":Path(h41_path).name,"sha256":hashlib.sha256(Path(h41_path).read_bytes()).hexdigest()},*sources]
    result["realCurveIdenticalOverlap"]=overlap
    return result

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("h41_path","archive","annual2025","annual2026"):p.add_argument(k,type=Path)
    a=p.parse_args()
    print(json.dumps(analyze(a.h41_path,a.archive,a.annual2025,a.annual2026),indent=2,allow_nan=False))
