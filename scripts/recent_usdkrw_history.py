"""Verified recent public USD/KRW daily observations; fallback for delayed FRED.
Separate source asset: no private records, no DB access, no interpolation."""
import json, math, urllib.request, argparse
from datetime import datetime, timezone, timedelta
from pathlib import Path
URL="https://query1.finance.yahoo.com/v8/finance/chart/KRW%3DX?interval=1d&range=1mo"
def parse_recent_fx(payload, now=None):
    now=now or datetime.now(timezone.utc)
    chart=payload.get("chart",{})
    if chart.get("error") or len(chart.get("result") or [])!=1: raise ValueError("FX chart response")
    result=chart["result"][0]; meta=result.get("meta",{})
    if meta.get("symbol")!="KRW=X" or meta.get("currency")!="KRW" or meta.get("instrumentType")!="CURRENCY" or meta.get("dataGranularity")!="1d": raise ValueError("FX identity")
    stamps=result.get("timestamp",[]); values=result["indicators"]["quote"][0]["close"]
    if len(stamps)!=len(values): raise ValueError("FX alignment")
    rows={}
    for t,v in zip(stamps,values):
        if v is None: continue
        d=datetime.fromtimestamp(t,timezone.utc).date()
        # Current FX day may still be in progress. Only completed UTC days.
        if not now.date()-timedelta(days=40)<=d<now.date(): continue
        if isinstance(v,bool) or not isinstance(v,(int,float)) or not math.isfinite(v) or not 100<v<10000: raise ValueError("FX value")
        key=d.isoformat()
        if key in rows and rows[key]!=v: raise ValueError("FX duplicate")
        rows[key]=v
    if not rows or now.date()-datetime.fromisoformat(max(rows)).date()>timedelta(days=7): raise ValueError("FX recent observations missing")
    return {"format":"PILOT_RECENT_FX_V1","source":"Yahoo Finance KRW=X","database_writes":0,"rows":[{"ticker":"USDKRW","date":d,"close":v} for d,v in sorted(rows.items())]}
def main():
    ap=argparse.ArgumentParser();ap.add_argument("--output",type=Path,required=True);args=ap.parse_args()
    args.output.unlink(missing_ok=True)
    with urllib.request.urlopen(urllib.request.Request(URL,headers={"User-Agent":"Mozilla/5.0","Accept":"application/json"}),timeout=12) as r:
        data=r.read(500001)
        if len(data)>500000: raise ValueError("FX response too large")
    p=parse_recent_fx(json.loads(data))
    args.output.write_text(json.dumps(p,separators=(",",":"))+"\n")
    print("RECENT_FX",len(p["rows"]),p["rows"][-1]["date"])
if __name__=="__main__":main()
