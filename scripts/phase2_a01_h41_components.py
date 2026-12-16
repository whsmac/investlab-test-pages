"""A-01 retrospective H.4.1 Wednesday balance-sheet component review.
Existing Board-labelled files only; no external access or actual risk score.
"""
import argparse
import csv
import json
from datetime import date, timedelta
from decimal import Decimal, InvalidOperation
from collections import Counter

SERIES = {
    "assets":("RESPPMA_N.WW","Assets: Total Assets: Total assets (Less eliminations from consolidation): Wednesday level"),
    "securities":("RESPPALG_N.WW","Assets: Securities Held Outright: Securities held outright: Wednesday level"),
    "treasury_general_account":("RESPPLLDT_N.WW","Liabilities and Capital: Liabilities: Deposits with F.R. Banks, other than reserve balances: U.S. Treasury, General Account: Wednesday level"),
    "reverse_repo_total":("RESPPLLR_N.WW","Liabilities and Capital: Liabilities: Reverse repurchase agreements: Wednesday level"),
}
HEADER=("Series Description","Unit:","Multiplier:","Currency:","Unique Identifier: ","Time Period")
HORIZONS=(1,4,13,52)
def numeric(s):
    if s.strip() in ("","ND","NA","-"):
        return None
    try:
        v=Decimal(s)
    except InvalidOperation:
        raise ValueError("invalid H41 number") from None
    if not v.is_finite() or v<0:
        raise ValueError("invalid H41 level")
    return v

def dates(start,end):
    if not date(2000,1,1)<=start<=end or start.weekday()!=2 or end.weekday()!=2:
        raise ValueError("Wednesday scope from 2000 required")
    return [start+timedelta(weeks=i) for i in range((end-start).days//7+1)]

def read_h41(path,start,end):
    days=dates(start,end)
    with open(path,encoding="utf-8-sig",newline="") as f:
        reader=csv.reader(f)
        header=[next(reader) for _ in range(6)]
        width=len(header[0])
        if any(len(row)!=width or row[0]!=name for row,name in zip(header,HEADER)):
            raise ValueError("H41 CSV metadata structure")
        indexes={}
        for name,(code,description) in SERIES.items():
            matches=[i for i,x in enumerate(header[5]) if x==code]
            if len(matches)!=1:
                raise ValueError("H41 series identity not unique: "+code)
            i=matches[0]
            if tuple(row[i] for row in header)!=(description,"Currency","1000000","USD","H41/H41/"+code,code):
                raise ValueError("H41 series metadata or unit: "+code)
            indexes[name]=i
        values={}
        previous=None
        for row in reader:
            if len(row)!=width:
                raise ValueError("H41 ragged row")
            d=date.fromisoformat(row[0])
            if previous is not None and d<=previous:
                raise ValueError("duplicate or out-of-order H41 date")
            previous=d
            if start<=d<=end:
                if d.weekday()!=2:
                    raise ValueError("unexpected non-Wednesday observation")
                values[d]={name:numeric(row[i]) for name,i in indexes.items()}
    return days,values

def sign(x):
    return "+" if x>0 else "-" if x<0 else "0"
def component_delta(first,last):
    return {k:str(last[k]-first[k]) for k in SERIES} if first and last and all(first[k] is not None and last[k] is not None for k in SERIES) else None
def summarize(days,values):
    complete=lambda d: d in values and all(values[d][k] is not None for k in SERIES)
    counts={k:sum(d in values and values[d][k] is not None for d in days) for k in SERIES}
    horizons={}
    for n in HORIZONS:
        changes=[]
        for i,d in enumerate(days):
            if i<n or not all(complete(x) for x in days[i-n:i+1]):
                continue
            delta={k:values[d][k]-values[days[i-n]][k] for k in SERIES}
            changes.append((d,delta))
        directions={k:dict(Counter(sign(v[k]) for _,v in changes)) for k in SERIES}
        combinations=Counter("".join(sign(v[k]) for k in SERIES) for _,v in changes)
        horizons[str(n)]={"eligible_windows":len(changes),"possible_windows":max(0,len(days)-n),"directions":directions,
                         "joint_sign_combinations_in_series_order":dict(sorted(combinations.items())),
                         "last_endpoint_delta_usd_millions":{k:str(v) for k,v in changes[-1][1].items()} if changes and changes[-1][0]==days[-1] else None,
                         "last_window_start":days[-1-n].isoformat() if len(days)>n and changes and changes[-1][0]==days[-1] else None}
    annual={}
    for y in sorted({d.year for d in days}):
        ds=[d for d in days if d.year==y]
        annual[str(y)]={"first":ds[0].isoformat(),"last":ds[-1].isoformat(),"planned_weeks":len(ds),
                        "complete_weeks":sum(complete(d) for d in ds),
                        "delta_usd_millions":component_delta(values.get(ds[0]),values.get(ds[-1])) if all(complete(d) for d in ds) else None}
    return {"requested_start":days[0].isoformat(),"requested_end":days[-1].isoformat(),
            "planned_wednesdays":len(days),"supplied_dates":len(values),"complete_weeks":sum(complete(d) for d in days),
            "numeric_count_by_series":counts,"series_order":list(SERIES),
            "annual":annual,"horizons_weeks":horizons,
            "whole_period_delta_usd_millions":component_delta(values.get(days[0]),values.get(days[-1])) if all(complete(d) for d in days) else None,
            "unit":"USD millions, Wednesday level", "reverse_repo_definition":"total reverse repurchase agreements; NOT overnight facility alone",
            "publication_instant_verified":False,"source_identity_independently_verified":False,
            "model_eligible":False,"retrospective_only":True,"actual_alerts_enabled":False}

def analyze(path,start,end):
    return summarize(*read_h41(path,start,end))

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("path")
    p.add_argument("--start",required=True,type=date.fromisoformat)
    p.add_argument("--end",required=True,type=date.fromisoformat)
    a=p.parse_args()
    print(json.dumps(analyze(a.path,a.start,a.end),indent=2,allow_nan=False))
