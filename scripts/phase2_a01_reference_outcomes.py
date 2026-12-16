"""A-01 private offline reference-date market outcomes; synthetic CI only.
Uses the unchanged 701 categories. No trading signal, model, or source redistribution.
"""
import argparse
import csv
import json
from bisect import bisect_left,bisect_right
from collections import Counter
from datetime import date,timedelta
from fractions import Fraction
from pathlib import Path
from statistics import median
from phase2_a01_cross_domain_persistence import HORIZONS,CATEGORIES,aligned_rows,classified_windows,read_inputs

def read_prices(path,excluded=()):
    excluded=set(excluded); seen=set();prices={}
    with Path(path).open(encoding="utf-8-sig",newline="") as fp:
        reader=csv.DictReader(fp)
        if reader.fieldnames!=["date","close"]:raise ValueError("date,close input required")
        previous=None
        for row in reader:
            d=date.fromisoformat(row["date"]);v=Fraction(row["close"])
            if v<=0 or d in seen or (previous is not None and d<=previous):raise ValueError("invalid/duplicate/unordered price")
            seen.add(d);previous=d
            if d in excluded:
                if d.weekday()<5:raise ValueError("only explicitly identified weekend exclusion here")
                continue
            if d.weekday()>4:raise ValueError("unreviewed weekend observation")
            if d>=date(2000,1,1):prices[d]=v
    if not excluded<=seen:raise ValueError("exclusion not found")
    return prices

def outcome(prices,observed,start,end):
    if end>observed[-1]:return "notMatured",None
    if start not in prices or end not in prices:return "missingEndpoint",None
    path=observed[bisect_left(observed,start):bisect_right(observed,end)]
    # This is a gap guard, not an official exchange calendar; no substitute date.
    if any((b-a).days>7 for a,b in zip(path,path[1:])):return "largeGap",None
    peak=prices[start];mdd=Fraction(0)
    for d in path:
        v=prices[d];peak=max(peak,v);mdd=min(mdd,v/peak-1)
    return "complete",(prices[end]/prices[start]-1,mdd)

def pct(v):
    return float(round(v*100,6))

def summarize_outcomes(days,h41,real10,dollar,prices):
    if not prices or any(v<=0 or type(d) is not date for d,v in prices.items()):raise ValueError("invalid price input")
    observed=sorted(prices); rows=aligned_rows(days,h41,real10,dollar); results={}
    for w in HORIZONS:
        categories={k:[] for k in CATEGORIES}; excluded=Counter(); candidate=Counter()
        for i,_,category in classified_windows(rows,w):
            if category is None:
                excluded["missingMacro"]+=1;continue
            candidate[category]+=1
            start=days[i];end=start+timedelta(weeks=w)
            state,values=outcome(prices,observed,start,end)
            if state!="complete":excluded[state]+=1;continue
            categories[category].append(values)
        groups={}
        for k,values in categories.items():
            n=len(values)
            groups[k]={"macroEndpoints":candidate[k],"completed":n,
                "medianReturnPct":pct(median([v[0] for v in values])) if n else None,
                "negativeReturns":sum(v[0]<0 for v in values),
                "medianObservedDrawdownPct":pct(median([v[1] for v in values])) if n else None,
                "worstObservedDrawdownPct":pct(min(v[1] for v in values)) if n else None}
        possible=max(0,len(days)-w);completed=sum(len(v) for v in categories.values())
        if completed+sum(excluded.values())!=possible or sum(candidate.values())!=possible-excluded["missingMacro"]:
            raise ValueError("candidate/outcome partition")
        results[str(w)]={"possibleMacroWindows":possible,"completedOutcomes":completed,
            "excluded":{k:excluded[k] for k in ("missingMacro","notMatured","missingEndpoint","largeGap")},"groups":groups}
    return {"macroFirst":days[0].isoformat(),"macroLast":days[-1].isoformat(),
        "priceFirst":observed[0].isoformat(),"priceLast":observed[-1].isoformat(),"priceRows":len(observed),
        "horizons":results,"overlappingWindows":True,"firstAvailabilityVerified":False,
        "officialSessionCalendarVerified":False,"sourceRightsIndependentlyVerified":False,
        "causalEffectVerified":False,"actualPredictivePerformance":False,"modelEligible":False}

def analyze(paths,price_path,excluded=()):
    days,h41,real10,dollar,_=read_inputs(*paths)
    return summarize_outcomes(days,h41,real10,dollar,read_prices(price_path,excluded))

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("h41_path","h10_path","archive","annual2025","annual2026","price_path"):p.add_argument(k,type=Path)
    p.add_argument("--exclude-date",action="append",type=date.fromisoformat,default=[])
    a=p.parse_args()
    print(json.dumps(analyze((a.h41_path,a.h10_path,a.archive,a.annual2025,a.annual2026),a.price_path,a.exclude_date),indent=2,allow_nan=False))
