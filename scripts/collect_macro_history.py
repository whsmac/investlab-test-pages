#!/usr/bin/env python3
"""Read-only macro observations aligned to a fixed historical price snapshot."""
import argparse,json,math,urllib.parse,urllib.request,urllib.error
from datetime import date,datetime,timedelta
from zoneinfo import ZoneInfo
from pathlib import Path
from scripts.collect_pattern_history import NY,calendar_sessions
SOURCES={"VIX":("^VIX","index_points",200),"TNX":("^TNX","yield_percent",20)}
def parse_chart(payload,key,start,end,sessions):
    symbol,unit,max_value=SOURCES[key]
    chart=payload.get("chart",{});r=chart.get("result")
    if chart.get("error") or not isinstance(r,list) or len(r)!=1:raise ValueError("macro chart result")
    r=r[0];m=r.get("meta",{})
    if m.get("symbol")!=symbol or m.get("exchangeTimezoneName") not in ("America/New_York","America/Chicago"):raise ValueError("macro source identity")
    tz=ZoneInfo(m["exchangeTimezoneName"])
    ts=r.get("timestamp",[]);q=r.get("indicators",{}).get("quote",[])
    values=q[0].get("close",[]) if len(q)==1 else []
    if len(ts)!=len(values) or len(ts)>6000:raise ValueError("macro observation count")
    rows={};seen=set();outside=0
    for t,v in zip(ts,values):
        d=datetime.fromtimestamp(t,tz).date()
        if d in seen or d<start or d>end:raise ValueError("macro date")
        seen.add(d)
        if v is None:continue
        if isinstance(v,bool) or not isinstance(v,(int,float)) or not math.isfinite(v) or v<=0 or v>max_value:raise ValueError("macro value")
        if d not in sessions:outside+=1;continue
        rows[d]=v
    if len(rows)<100:raise ValueError("macro history insufficient")
    return {"status":"ok","symbol":symbol,"unit":unit,"count":len(rows),"missingEquitySessions":len(sessions-rows.keys()),"otherCalendarSessions":outside,"first":min(rows).isoformat(),"last":max(rows).isoformat(),"rows":[{"date":d.isoformat(),"close":rows[d]} for d in sorted(rows)]}
def fetch(key,start,end):
    symbol=SOURCES[key][0]
    p1=int(datetime.combine(start,datetime.min.time(),NY).timestamp())
    p2=int(datetime.combine(end+timedelta(days=1),datetime.min.time(),NY).timestamp())
    url="https://query1.finance.yahoo.com/v8/finance/chart/"+urllib.parse.quote(symbol,safe="")+"?"+urllib.parse.urlencode({"period1":p1,"period2":p2,"interval":"1d"})
    req=urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0 (compatible; INVESTLAB-TEST/1.0)","Accept":"application/json"})
    with urllib.request.urlopen(req,timeout=20) as response:
        raw=response.read(5_000_001)
        if len(raw)>5_000_000:raise ValueError("macro response size")
    return json.loads(raw)
def collect(history,output):
    d=json.loads(history.read_text(encoding="utf-8"))
    if d.get("format")!="INVESTLAB_PATTERN_RESEARCH_V1" or d.get("database_writes")!=0:raise ValueError("history provenance")
    start=date.fromisoformat(d["requestedFrom"]);end=date.fromisoformat(d["asOf"])
    sessions=calendar_sessions(start,end)
    out={"format":"INVESTLAB_MACRO_RESEARCH_V1","source":"Yahoo Finance unofficial chart endpoint","asOf":d["asOf"],"database_writes":0,"series":{}}
    limited=False
    for k in SOURCES:
        try:
            if limited:raise ValueError("skipped after rate limit")
            s=parse_chart(fetch(k,start,end),k,start,end,sessions)
        except (ValueError,KeyError,TypeError,OverflowError,OSError,AttributeError) as exc:
            if isinstance(exc,urllib.error.HTTPError) and exc.code==429:limited=True
            s={"status":"unavailable","reason":str(exc)[:180]}
        out["series"][k]=s
        print(k,s["status"],s.get("count"),s.get("first"),s.get("last"),"missing",s.get("missingEquitySessions"),s.get("reason",""),flush=True)
    output.write_text(json.dumps(out,separators=(",",":"))+"\n",encoding="utf-8")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("history",type=Path);p.add_argument("output",type=Path);a=p.parse_args();collect(a.history,a.output)
