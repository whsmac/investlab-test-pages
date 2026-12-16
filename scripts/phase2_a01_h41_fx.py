"""A-01 existing H.4.1 and H.10 source-labelled data, retrospective weekly comparison.
Exact common Wednesday observations only. No exchange-calendar substitution, causation, forecast or trading use.
"""
import argparse
import hashlib
import json
import math
from datetime import date
from pathlib import Path
from statistics import correlation
from phase2_a01_h41_components import SERIES, dates, read_h41
from phase2_market_source import parse_h10

START, END = date(2023,12,13), date(2026,12,2)
BROAD = "JRXWTFB_N.B"

def direction(x):
    return 1 if x>0 else -1 if x<0 else 0

def summarize(days, h41, dollar):
    if not days or days!=dates(days[0],days[-1]):
        raise ValueError("exact consecutive Wednesday schedule required")
    for d in days:
        for key,v in h41.get(d,{}).items():
            if key not in SERIES or v is not None and (not math.isfinite(v) or v<0):
                raise ValueError("invalid H41 component")
        v=dollar.get(d)
        if v is not None and (not math.isfinite(v) or v<=0):
            raise ValueError("invalid broad dollar observation")
    output={}
    for key in SERIES:
        valid=lambda d:h41.get(d,{}).get(key) is not None and dollar.get(d) is not None
        pairs=[]
        for a,b in zip(days,days[1:]):
            if valid(a) and valid(b):
                pairs.append((float(h41[b][key]-h41[a][key]),100*(dollar[b]/dollar[a]-1)))
        x=[p[0] for p in pairs];y=[p[1] for p in pairs]
        try:
            r=round(correlation(x,y),6) if len(x)>=2 else None
        except (ValueError,ZeroDivisionError):
            r=None
        output[key]={"h41NumericWednesdays":sum(h41.get(d,{}).get(key) is not None for d in days),
                     "jointNumericWednesdays":sum(valid(d) for d in days),
                     "adjacentPairs":len(pairs),"excludedAdjacentPairs":len(days)-1-len(pairs),
                     "pearson":r,
                     "sameNonzeroDirection":sum(direction(a)*direction(b)>0 for a,b in pairs),
                     "oppositeNonzeroDirection":sum(direction(a)*direction(b)<0 for a,b in pairs),
                     "zeroEither":sum(a==0 or b==0 for a,b in pairs)}
    return {"start":days[0].isoformat(),"end":days[-1].isoformat(),"plannedWednesdays":len(days),
            "dollarNumericWednesdays":sum(dollar.get(d) is not None for d in days),
            "dollarMissingWednesdays":sum(dollar.get(d) is None for d in days),
            "comparison":output,"unitH41":"USD millions (Wednesday level change)",
            "unitDollar":"% change in nominal broad dollar index between exact Wednesdays",
            "reverseRepoDefinition":"total reverse repurchase agreements (not ON RRP)",
            "actualSourceAuthenticityVerified":False,"calendarVerified":False,"firstAvailabilityVerified":False,
            "causationVerified":False,"predictivePerformanceVerified":False,"modelEligible":False}

def analyze(h41_path,h10_path,through="2026-12-16",start=START,end=END):
    days,h41=read_h41(h41_path,start,end)
    raw=Path(h10_path).read_bytes()
    selected=next(p for p in parse_h10(raw,through) if p["sourceSeries"]==BROAD)
    dollar={date.fromisoformat(r["observationDate"]):r["value"] for r in selected["packet"]}
    result=summarize(days,h41,dollar)
    result["sourceFiles"]=[{"filename":Path(h41_path).name,"sha256":hashlib.sha256(Path(h41_path).read_bytes()).hexdigest()},{"filename":Path(h10_path).name,"sha256":selected["sha256"]}]
    return result

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("h41_path");parser.add_argument("h10_path")
    args=parser.parse_args()
    print(json.dumps(analyze(args.h41_path,args.h10_path),indent=2,allow_nan=False))
