"""A-01 descriptive recovery timing on existing permitted personal index and macro inputs.
No forecasting, threshold fitting, new collection, or publication.
"""
import argparse
import json
from collections import Counter
from datetime import date,timedelta
from pathlib import Path
from phase2_a01_cross_domain_persistence import aligned_rows,classified_windows,read_inputs,KEYS,DIRECTIONS
from phase2_a01_fred_reference_outcomes import read_normalized

THRESHOLDS=(10,5) # 10% existing candidate; 5% separately labelled research sensitivity.
MACRO_WEEKS=4

def drawdown_recoveries(prices,threshold):
    if threshold not in THRESHOLDS or not prices or any(type(d) is not date or d<date(2000,1,1) or v<=0 for d,v in prices.items()):
        raise ValueError("invalid prices or threshold")
    observed=sorted(prices);peak=observed[0];active=None;episodes=[]
    for d in observed[1:]:
        if active is None and prices[d]>=prices[peak]:
            peak=d;continue
        if active is None and prices[d]*100<=prices[peak]*(100-threshold):
            active={"peak":peak,"trigger":d,"trough":d,"recovery":None,"boundary":peak==observed[0]}
        if active is None:continue
        if prices[d]<prices[active["trough"]]:active["trough"]=d
        if prices[d]>=prices[peak]:
            active["recovery"]=d;episodes.append(active);active=None;peak=d
    if active is not None:episodes.append(active)
    return episodes

def preceding_reference(point,first,last,by_day):
    if point is None:return {"status":"unrecovered"}
    # Always the strictly preceding Wednesday, never the point itself or a later date.
    offset=(point.weekday()-2)%7 or 7
    end=point-timedelta(days=offset);start=end-timedelta(weeks=MACRO_WEEKS)
    if start<first or end>last:return {"status":"outsideMacroCoverage"}
    value=by_day.get(end)
    if value is None or value[1] is None:return {"status":"missingMacro"}
    directions,category=value
    return {"status":"complete","referenceStart":start.isoformat(),"referenceEnd":end.isoformat(),
            "lagCalendarDays":offset,"category":category,"directions":directions}

def summarize(days,h41,real10,dollar,prices,recent_from):
    if type(recent_from) is not date or recent_from<date(2000,1,1):raise ValueError("research floor")
    rows=aligned_rows(days,h41,real10,dollar)
    by_day={days[i]:(directions,category) for i,directions,category in classified_windows(rows,MACRO_WEEKS)}
    results={}
    for threshold in THRESHOLDS:
        episodes=drawdown_recoveries(prices,threshold)
        selected=[e for e in episodes if e["trigger"]>=recent_from]
        journal=[];paired=Counter()
        for e in selected:
            if e["boundary"]:
                trough={"status":"boundaryPeak"};recovery={"status":"unrecovered" if e["recovery"] is None else "boundaryPeak"}
            else:
                trough=preceding_reference(e["trough"],days[0],days[-1],by_day)
                recovery=preceding_reference(e["recovery"],days[0],days[-1],by_day)
            both=trough["status"]==recovery["status"]=="complete"
            if both:
                for k in KEYS:paired[(k,trough["directions"][k],recovery["directions"][k])]+=1
            journal.append({"peak":e["peak"].isoformat(),"trigger":e["trigger"].isoformat(),"trough":e["trough"].isoformat(),
                            "recovery":e["recovery"].isoformat() if e["recovery"] else None,"boundaryPeak":e["boundary"],
                            "troughReference":trough,"recoveryReference":recovery,"pairedComplete":both})
        n=sum(x["pairedComplete"] for x in journal)
        if any(sum(v for (key,_,_),v in paired.items() if key==k)!=n for k in KEYS):raise ValueError("paired counts mismatch")
        results[str(threshold)]={"recentEpisodeCount":len(journal),"observedRecoveryCount":sum(bool(e["recovery"]) for e in journal),
          "pairedCompleteCount":n,"troughStatusCounts":dict(Counter(e["troughReference"]["status"] for e in journal)),
          "recoveryStatusCounts":dict(Counter(e["recoveryReference"]["status"] for e in journal)),
          "directionPairs":{k:{a:{b:paired[k,a,b] for b in DIRECTIONS} for a in DIRECTIONS} for k in KEYS},"episodes":journal}
    return {"scopeFrom":recent_from.isoformat(),"macroWeeks":MACRO_WEEKS,"thresholds":results,"primaryThreshold":10,"sensitivityThreshold":5,
            "officialSessionCalendarVerified":False,"sourceRightsIndependentlyVerified":False,"firstAvailabilityVerified":False,
            "retrospectiveTurningPoint":True,"actualPredictivePerformance":False,"modelEligible":False}

def analyze(paths,normalized,start,end):
    days,h41,real10,dollar,_=read_inputs(*paths);prices,_=read_normalized(normalized,start,end)
    return summarize(days,h41,real10,dollar,prices,start)

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    for k in ("h41_path","h10_path","archive","annual2025","annual2026","normalized"):p.add_argument(k,type=Path)
    p.add_argument("--start",required=True,type=date.fromisoformat);p.add_argument("--end",required=True,type=date.fromisoformat)
    a=p.parse_args()
    print(json.dumps(analyze((a.h41_path,a.h10_path,a.archive,a.annual2025,a.annual2026),a.normalized,a.start,a.end),indent=2,allow_nan=False))
