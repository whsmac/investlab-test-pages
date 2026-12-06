#!/usr/bin/env python3
"""Phase 2 read-only research collection. No private data or database access."""
import argparse,json,math,urllib.request,urllib.parse,urllib.error
from datetime import datetime,date,timedelta,timezone
from zoneinfo import ZoneInfo
from pathlib import Path
import exchange_calendars as xc
NY=ZoneInfo("America/New_York")
SYMBOLS={"NDX":"^NDX","SPX":"^GSPC","TSLA":"TSLA","TQQQ":"TQQQ","QLD":"QLD","USD":"USD","BITU":"BITU"}
def validate_chart(payload,key,start,end,sessions):
    result=payload.get("chart",{}).get("result")
    if payload.get("chart",{}).get("error") or not isinstance(result,list) or len(result)!=1:raise ValueError("chart result")
    r=result[0];m=r.get("meta",{})
    if m.get("symbol")!=SYMBOLS[key] or m.get("currency")!="USD" or m.get("exchangeTimezoneName")!="America/New_York":raise ValueError("source identity")
    ts=r.get("timestamp",[]);quotes=r.get("indicators",{}).get("quote",[])
    quote=quotes[0] if len(quotes)==1 else {}
    closes=quote.get("close",[])
    if len(ts)!=len(closes) or len(ts)>6000:raise ValueError("observation count")
    first_stamp=m.get("firstTradeDate")
    if not isinstance(first_stamp,(int,float)) or isinstance(first_stamp,bool):raise ValueError("first trade date unavailable")
    listed=datetime.fromtimestamp(first_stamp,NY).date()
    earliest=max(start,listed)
    expected={d for d in sessions if earliest<=d<=end}
    if len(expected)<100:raise ValueError("insufficient listed sessions")
    rows={}
    for i,(t,v) in enumerate(zip(ts,closes)):
        d=datetime.fromtimestamp(t,NY).date()
        if d<earliest or d>end:raise ValueError("out-of-range session")
        if v is None:continue
        if isinstance(v,bool) or not isinstance(v,(int,float)) or not math.isfinite(v) or v<=0 or d in rows:raise ValueError("invalid or duplicate close")
        row={"date":d.isoformat(),"close":v}
        def field(name):
            a=quote.get(name,[])
            return a[i] if isinstance(a,list) and len(a)==len(ts) else None
        o,h,l=field("open"),field("high"),field("low")
        if all(not isinstance(x,bool) and isinstance(x,(int,float)) and math.isfinite(x) and x>0 for x in (o,h,l)) and l<=min(o,v)<=max(o,v)<=h:
            row.update(open=o,high=h,low=l)
        vol=field("volume")
        if key not in ("NDX","SPX") and not isinstance(vol,bool) and isinstance(vol,(int,float)) and math.isfinite(vol) and vol>=0:
            row["volume"]=vol
        rows[d]=row
    missing=expected-rows.keys();extra=rows.keys()-expected
    if missing or extra:raise ValueError(f"calendar mismatch missing={len(missing)} extra={len(extra)}")
    # Split-adjusted quote.close per provider convention, not total-return adjusted.
    # Calendar is XNYS regular-session proxy, not independent vendor price verification.
    basis="index_close" if key in ("NDX","SPX") else "split_adjusted_close"
    return {"status":"ok","ticker":key,"source_symbol":SYMBOLS[key],"priceBasis":basis,"listed_from":listed.isoformat(),"first":min(rows).isoformat(),"last":max(rows).isoformat(),"count":len(rows),"rows":[rows[d] for d in sorted(rows)]}
def fetch(key,start,end):
    p1=int(datetime.combine(start,datetime.min.time(),NY).timestamp())
    p2=int(datetime.combine(end+timedelta(days=1),datetime.min.time(),NY).timestamp())
    url="https://query1.finance.yahoo.com/v8/finance/chart/"+urllib.parse.quote(SYMBOLS[key],safe="")+"?"+urllib.parse.urlencode({"period1":p1,"period2":p2,"interval":"1d","events":"splits"})
    request=urllib.request.Request(url,headers={"User-Agent":"Mozilla/5.0 (compatible; INVESTLAB-TEST/1.0)","Accept":"application/json"})
    with urllib.request.urlopen(request,timeout=15) as response:
        raw=response.read(5_000_001)
        if len(raw)>5_000_000:raise ValueError("response size")
    return json.loads(raw)
def calendar_sessions(start,end):
    calendar=xc.get_calendar("XNYS",start=(start-timedelta(days=7)).isoformat(),end=(end+timedelta(days=7)).isoformat())
    return {x.date() for x in calendar.sessions if start<=x.date()<=end}
def collect(output,fetcher=fetch,today=None):
    today=today or datetime.now(NY).date()
    end=today-timedelta(days=1);start=end-timedelta(days=20*365+5)
    sessions=calendar_sessions(start,end)
    next_session=min(calendar_sessions(today,today+timedelta(days=14)))
    result={"format":"INVESTLAB_PATTERN_RESEARCH_V1","source":"Yahoo Finance unofficial chart endpoint","calendar":"XNYS exchange_calendars 4.11.1 (US session proxy)","asOf":end.isoformat(),"requestedFrom":start.isoformat(),"nextSession":next_session.isoformat(),"database_writes":0,"series":{}}
    limited=False
    for key in SYMBOLS:
        try:
            if limited:raise ValueError("skipped after source rate limit")
            series=validate_chart(fetcher(key,start,end),key,start,end,sessions)
        except (ValueError,KeyError,TypeError,OverflowError,OSError,AttributeError) as exc:
            if isinstance(exc,urllib.error.HTTPError) and exc.code==429:limited=True
            series={"status":"unavailable","reason":str(exc)[:180]}
        result["series"][key]=series
        print(key,series["status"],series.get("count",""),series.get("first",""),series.get("last",""),series.get("reason",""),flush=True)
    output.parent.mkdir(parents=True,exist_ok=True)
    output.write_text(json.dumps(result,separators=(",",":"))+"\n",encoding="utf-8")
    return result
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--output",type=Path,required=True);args=p.parse_args()
    collect(args.output)
