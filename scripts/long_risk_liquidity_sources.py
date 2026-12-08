"""Official-source isolated coverage smoke; values kept only in process memory."""
import argparse
import csv
import io
import json
import re
import urllib.request
import urllib.error
from datetime import date, datetime, timezone
from pathlib import Path
from scripts.long_risk_direct_sources import Tables, NoRedirect
from scripts.long_risk_credit_sources import number
from scripts.long_risk_quality import policy_gate

SOURCES = {"UST_2025":"https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/2025/all?type=daily_treasury_yield_curve&field_tdr_date_value=2025&page&_format=csv","UST_2026":"https://home.treasury.gov/resource-center/data-chart-center/interest-rates/daily-treasury-rates.csv/2026/all?type=daily_treasury_yield_curve&field_tdr_date_value=2026&page&_format=csv","FED_H41_20261203":"https://www.federalreserve.gov/releases/h41/20261203/"}
RELEASE_DATE = "2026-12-03"
OBS_DATE = "2026-12-02"

def parse_rates(raw, year, cutoff):
    reader=csv.DictReader(io.StringIO(raw.lstrip("\ufeff")))
    if not reader.fieldnames or not {"Date","2 Yr","10 Yr"} <= set(reader.fieldnames) or len(reader.fieldnames)!=len(set(reader.fieldnames)):
        raise ValueError("rate header mismatch")
    out={k:[] for k in ("UST_2Y","UST_10Y","UST_10Y_MINUS_2Y")}
    seen=set()
    for r in reader:
        if None in r or None in r.values(): raise ValueError("malformed rate row")
        s=r["Date"].strip()
        d=None
        for fmt in ("%m/%d/%Y","%m/%d/%y","%Y-%m-%d"):
            try: d=datetime.strptime(s,fmt).date(); break
            except ValueError: pass
        if d is None or d.year!=year or d>cutoff or d in seen:
            raise ValueError("invalid rate date")
        seen.add(d)
        a,b=number(r["2 Yr"],0,100),number(r["10 Yr"],0,100)
        if a is not None: out["UST_2Y"].append([d.isoformat(),a])
        if b is not None: out["UST_10Y"].append([d.isoformat(),b])
        if a is not None and b is not None: out["UST_10Y_MINUS_2Y"].append([d.isoformat(),round(b-a,6)])
    if not all(out.values()): raise ValueError("empty rate series")
    return {k:sorted(v) for k,v in out.items()}

def parse_h41(raw, cutoff):
    if cutoff < date.fromisoformat(RELEASE_DATE): raise ValueError("future release")
    p=Tables(); p.feed(raw)
    page=" ".join(" ".join(p.text).split()).lower()
    if not re.search(r"release date:\s*december\s+0?3,\s*2026",page):
        raise ValueError("release date mismatch")
    matches=[]
    for t in p.tables:
        rows=[(i,r) for i,r in enumerate(t) if r and r[0].strip().lower()=="total assets"]
        for i,r in rows:
            header=" ".join(" ".join(x) for x in t[:i]).lower()
            if "eliminations from consolidation" in header and re.search(r"dec\.?\s+0?2,\s*2026",header):
                matches.append(r)
    if len(matches)!=1 or len(matches[0])!=5: raise ValueError("asset table ambiguous")
    row=matches[0]
    if row[1].replace(" ","") not in ("(0)","0"): raise ValueError("unexpected consolidation column")
    v=number(row[2],0,100000000)
    if v is None or v<=0: raise ValueError("missing total assets")
    return {"FED_TOTAL_ASSETS_CONSOLIDATED_MILLIONS":[[OBS_DATE,v]]}

def fetch(url):
    if url not in SOURCES.values(): raise ValueError("endpoint not approved")
    req=urllib.request.Request(url,headers={"User-Agent":"INVESTLAB research preview/1.0"})
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=25) as r:
        raw=r.read(4000001)
        if len(raw)>4000000: raise ValueError("response too large")
        return raw.decode("utf-8-sig")

def collect(policy,download=fetch,now=None):
    now=now or datetime.now(timezone.utc)
    result={}
    for k,url in SOURCES.items():
        if not policy_gate(policy,"auto_collect",[k])["allowed"] or policy["sources"][k].get("url")!=url:
            result[k]={"status":"policy_blocked"}; continue
        try:
            raw=download(url)
            data=parse_h41(raw,now.date()) if k.startswith("FED") else parse_rates(raw,int(k[-4:]),now.date())
            result[k]={"status":"ok","document_release_date":RELEASE_DATE if k.startswith("FED") else None,
                       "series":{i:{"count":len(v),"first":v[0][0],"last":v[-1][0]} for i,v in data.items()}}
        except urllib.error.HTTPError as e: result[k]={"status":"http_error","code":e.code}
        except OSError: result[k]={"status":"transport_failure"}
        except (ValueError,TypeError,KeyError,IndexError,OverflowError,AttributeError) as e:
            result[k]={"status":"invalid_source","reason":str(e) if str(e) in ("asset table ambiguous","release date mismatch","rate header mismatch","invalid rate date","unexpected consolidation column","empty rate series","nested table","malformed rate row") else "validation failed"}
    return {"format":"INVESTLAB_LIQUIDITY_SMOKE_V1","sources":result,"database_writes":0,"actual_alerts_enabled":False,"backtest_eligible":False}

if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--policy",type=Path,required=True)
    a=p.parse_args();report=collect(json.loads(a.policy.read_text()))
    print(json.dumps(report,sort_keys=True))
    if not all(v["status"]=="ok" for v in report["sources"].values()): raise SystemExit("coverage incomplete")
