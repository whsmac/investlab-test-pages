"""Private A-01 adapter for the existing FRED index converter output.
Reuse exact 705 and 707 methods, preserving missing dates as missing.
No downloads, publication, model or verified calendar.
"""
import argparse
import csv
import json
import re
from datetime import date
from fractions import Fraction
from pathlib import Path
from phase2_a01_cross_domain_persistence import read_inputs
from phase2_a01_reference_outcomes import summarize_outcomes
from phase2_a01_disjoint_reference import summarize_disjoint

def read_normalized(path,start,end):
    if type(start) is not date or type(end) is not date or not date(2000,1,1)<=start<=end:
        raise ValueError("research scope")
    prices={};previous=None;missing=0;rows=0
    with Path(path).open(encoding="utf-8-sig",newline="") as fp:
        reader=csv.DictReader(fp)
        if reader.fieldnames!=["date","close"]:raise ValueError("existing normalized converter output required")
        for row in reader:
            if set(row)!={"date","close"} or row["close"] is None:raise ValueError("invalid CSV columns")
            d=date.fromisoformat(row["date"])
            if d.isoformat()!=row["date"] or not start<=d<=end or d.weekday()>4 or previous is not None and d<=previous:
                raise ValueError("out-of-scope, duplicate, unordered or weekend date")
            previous=d;rows+=1
            value=row["close"]
            if value in ("","."):missing+=1;continue
            if not re.fullmatch(r"(?:\d+(?:\.\d*)?|\.\d+)",value):raise ValueError("invalid numeric close")
            v=Fraction(value)
            if v<=0:raise ValueError("invalid close")
            prices[d]=v
    if not prices or len(prices)+missing!=rows:raise ValueError("missing-only or inconsistent coverage")
    return prices,{"inputRows":rows,"explicitMissingRows":missing,"numericRows":len(prices),"calendarVerified":False,
                   "sourceIdentityVerified":False,"firstAvailabilityVerified":False,"sourceRightsIndependentlyVerified":False}

def analyze(paths,normalized,start,end):
    days,h41,real10,dollar,_=read_inputs(*paths)
    prices,coverage=read_normalized(normalized,start,end)
    return {"coverage":coverage,
            "overlapping":summarize_outcomes(days,h41,real10,dollar,prices),
            "disjoint":summarize_disjoint(days,h41,real10,dollar,prices),
            "localResearchOnly":True,"modelEligible":False}

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("h41_path","h10_path","archive","annual2025","annual2026","normalized"):p.add_argument(k,type=Path)
    p.add_argument("--start",required=True,type=date.fromisoformat);p.add_argument("--end",required=True,type=date.fromisoformat)
    a=p.parse_args()
    print(json.dumps(analyze((a.h41_path,a.h10_path,a.archive,a.annual2025,a.annual2026),a.normalized,a.start,a.end),indent=2,allow_nan=False))
