"""A-01 sensitivity review: disjoint reference + outcome windows within fixed phases.
No pooling across phases, no selection of the best phase, no forecasting.
"""
import argparse
import json
from collections import Counter
from datetime import date,timedelta
from pathlib import Path
from statistics import median
from phase2_a01_cross_domain_persistence import HORIZONS,CATEGORIES,aligned_rows,classified_windows,read_inputs
from phase2_a01_reference_outcomes import outcome,pct,read_prices

def summarize_disjoint(days,h41,real10,dollar,prices):
    if not prices or any(type(d) is not date or v<=0 for d,v in prices.items()):
        raise ValueError("invalid price input")
    observed=sorted(prices)
    rows=aligned_rows(days,h41,real10,dollar)
    results={}
    for w in HORIZONS:
        stride=2*w+1
        phases=[{"excluded":Counter(),"groups":{k:[] for k in CATEGORIES},"planned":0,"previousEnd":None} for _ in range(stride)]
        for i,_,category in classified_windows(rows,w):
            # Fixed origin is the first possible macro endpoint, even if missing.
            phase=phases[(i-w)%stride]
            begin=days[i-w];end=days[i]+timedelta(weeks=w)
            if phase["previousEnd"] is not None and begin<=phase["previousEnd"]:
                raise ValueError("overlapping reference/outcome intervals")
            phase["previousEnd"]=end
            phase["planned"]+=1
            if category is None:
                phase["excluded"]["missingMacro"]+=1
                continue
            state,values=outcome(prices,observed,days[i],end)
            if state!="complete":
                phase["excluded"][state]+=1
            else:
                phase["groups"][category].append(values)
        reports=[]
        for offset,phase in enumerate(phases):
            completed=sum(len(v) for v in phase["groups"].values())
            excluded={k:phase["excluded"][k] for k in ("missingMacro","notMatured","missingEndpoint","largeGap")}
            if completed+sum(excluded.values())!=phase["planned"]:
                raise ValueError("phase partition mismatch")
            groups={k:{"completed":len(v),"medianReturnPct":pct(median(x[0] for x in v)) if v else None,
                       "medianObservedDrawdownPct":pct(median(x[1] for x in v)) if v else None} for k,v in phase["groups"].items()}
            reports.append({"offset":offset,"planned":phase["planned"],"completed":completed,"excluded":excluded,"groups":groups})
        if sum(p["planned"] for p in reports)!=max(0,len(days)-w):
            raise ValueError("all endpoints must partition exactly once")
        results[str(w)]={"strideWeeks":stride,"primaryOffset":0,"phases":reports}
    return {"firstWednesday":days[0].isoformat(),"lastWednesday":days[-1].isoformat(),"horizons":results,
            "withinPhaseIntervalsDisjoint":True,"acrossPhaseIntervalsMayOverlap":True,"phasesPooled":False,
            "statisticalIndependenceVerified":False,"firstAvailabilityVerified":False,"sourceRightsIndependentlyVerified":False,
            "officialSessionCalendarVerified":False,"actualPredictivePerformance":False,"modelEligible":False}

def analyze(paths,price_path,excluded=()):
    days,h41,real10,dollar,_=read_inputs(*paths)
    return summarize_disjoint(days,h41,real10,dollar,read_prices(price_path,excluded))

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("h41_path","h10_path","archive","annual2025","annual2026","price_path"):p.add_argument(k,type=Path)
    p.add_argument("--exclude-date",action="append",type=date.fromisoformat,default=[])
    a=p.parse_args()
    print(json.dumps(analyze((a.h41_path,a.h10_path,a.archive,a.annual2025,a.annual2026),a.price_path,a.exclude_date),indent=2,allow_nan=False))
