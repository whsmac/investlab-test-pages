#!/usr/bin/env python3
"""Volume research quality gate. Use fixed price snapshot; no user data."""
import argparse,json,math,urllib.error
from datetime import date,datetime
from pathlib import Path
from scripts.collect_pattern_history import fetch,NY
SYMBOLS=("TSLA","TQQQ","QLD","USD","BITU")
def review_volume(payload,key,fixed,start,end,*,include_research_inputs=False):
    chart=payload.get("chart",{});results=chart.get("result")
    if chart.get("error") or not isinstance(results,list) or len(results)!=1:raise ValueError("chart result")
    r=results[0];meta=r.get("meta",{})
    if meta.get("symbol")!=key or meta.get("currency")!="USD" or meta.get("exchangeTimezoneName")!="America/New_York":raise ValueError("source identity")
    ts=r.get("timestamp",[]);q=r.get("indicators",{}).get("quote",[])
    if len(q)!=1 or len(ts)>6000:raise ValueError("quote structure")
    close=q[0].get("close",[]);volume=q[0].get("volume",[])
    if len(ts)!=len(close) or len(ts)!=len(volume):raise ValueError("volume count")
    expected={date.fromisoformat(x["date"]):x["close"] for x in fixed["rows"]}
    if len(expected)!=len(fixed["rows"]):raise ValueError("duplicate fixed date")
    seen=set();valid={};missing=0;invalid=0;mismatch=0;outside=0
    for t,c,v in zip(ts,close,volume):
        day=datetime.fromtimestamp(t,NY).date()
        if day in seen or day<start or day>end:raise ValueError("duplicate or out-of-range date")
        seen.add(day)
        if day not in expected:
            if c is not None or v is not None:outside+=1
            continue
        if c is None:continue
        if isinstance(c,bool) or not isinstance(c,(int,float)) or not math.isfinite(c) or c<=0:raise ValueError("invalid close")
        if abs(c/expected[day]-1)>1e-5:
            mismatch+=1;continue
        if v is None or v==0:missing+=1;continue
        if isinstance(v,bool) or not isinstance(v,(int,float)) or not math.isfinite(v) or v<0 or int(v)!=v or v>1e12:
            invalid+=1;continue
        valid[day]=int(v)
    absent=len(expected.keys()-seen)
    splits=r.get("events",{}).get("splits",{})
    if not isinstance(splits,dict):raise ValueError("split structure")
    splitdays=set()
    for s in splits.values():
        n=s.get("numerator");den=s.get("denominator")
        if not isinstance(n,(int,float)) or not isinstance(den,(int,float)) or not math.isfinite(n) or not math.isfinite(den) or n<=0 or den<=0:raise ValueError("split ratio")
        day=datetime.fromtimestamp(s["date"],NY).date()
        if day<start or day>end:raise ValueError("split date")
        splitdays.add(day)
    days=sorted(expected);excluded=set()
    for split in splitdays:
        pos=next((i for i,d in enumerate(days) if d>=split),len(days))
        excluded.update(days[max(0,pos-20):pos+21])
    usable={d:v for d,v in valid.items() if d not in excluded}
    windows=0
    for i in range(20,len(days)):
        if all(d in usable for d in days[i-20:i]):windows+=1
    status="RESEARCH_INPUT_ONLY" if mismatch==0 and outside==0 and invalid==0 and windows>=100 else "BLOCKED"
    report={"status":status,"expected":len(expected),"valid":len(valid),"usableAfterSplitExclusion":len(usable),"missingOrZero":missing,"missingDate":absent,"otherUnusable":len(expected)-len(valid)-missing-absent-invalid-mismatch,"invalid":invalid,"closeMismatch":mismatch,"unexpectedDates":outside,"splitEvents":len(splitdays),"excludedValidSessions":len(valid)-len(usable),"completePrior20Windows":windows,"volumeBasis":"vendor_reported_unverified_adjustment","modelAuthorized":False}
    if include_research_inputs and status=="RESEARCH_INPUT_ONLY":
        report["researchRows"]=[{"date":d.isoformat(),"volume":valid[d]} for d in sorted(valid)]
        report["splitDates"]=[d.isoformat() for d in sorted(splitdays)]
    return report
def collect(history,output,*,include_research_inputs=False):
    d=json.loads(history.read_text(encoding="utf-8"))
    if d.get("format")!="INVESTLAB_PATTERN_RESEARCH_V1" or d.get("database_writes")!=0:raise ValueError("snapshot provenance")
    start=date.fromisoformat(d["requestedFrom"]);end=date.fromisoformat(d["asOf"])
    report={"format":"INVESTLAB_VOLUME_QUALITY_V1","asOf":d["asOf"],"sourceRun":47607409680,"notificationsEnabled":False,"modelAuthorized":False,"series":{}}
    limited=False
    for k in SYMBOLS:
        try:
            if limited:raise ValueError("skipped after rate limit")
            s=d["series"][k]
            if s["status"]!="ok":raise ValueError("fixed price history unavailable")
            x=review_volume(fetch(k,start,end),k,s,start,end,include_research_inputs=include_research_inputs)
        except (ValueError,KeyError,TypeError,OverflowError,OSError,AttributeError) as exc:
            if isinstance(exc,urllib.error.HTTPError) and exc.code==429:limited=True
            x={"status":"UNAVAILABLE","reason":str(exc)[:180],"modelAuthorized":False}
        report["series"][k]=x
        print(k,json.dumps({key:value for key,value in x.items() if key not in ("researchRows","splitDates")},separators=(",",":")),flush=True)
    output.write_text(json.dumps(report,separators=(",",":"))+"\n",encoding="utf-8")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("history",type=Path);p.add_argument("output",type=Path);p.add_argument("--research-inputs",action="store_true");a=p.parse_args();collect(a.history,a.output,include_research_inputs=a.research_inputs)
