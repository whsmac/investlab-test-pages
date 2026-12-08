"""Dated official-source research smoke; independent of V1 monitor and archive."""
import argparse
import csv
import io
import json
import math
import re
import urllib.request
import urllib.error
from datetime import date, datetime, timezone
from pathlib import Path
from scripts.long_risk_direct_sources import Tables, NoRedirect
from scripts.long_risk_quality import policy_gate
from scripts.long_risk_archive import digest

SOURCES = {"FED_SLOOS_202610":"https://www.federalreserve.gov/data/sloos/sloos-202610-chart-data.htm","FED_H6_20261124":"https://www.federalreserve.gov/releases/h6/20261124/","TREASURY_YIELD_ARCHIVE":"https://home.treasury.gov/system/files/276/yield-curve-rates-1990-2024.csv"}
RELEASES = {"FED_SLOOS_202610":"2026-11-02","FED_H6_20261124":"2026-11-24",
            "TREASURY_YIELD_ARCHIVE":None}
SLOOS_KEYS = ("FED_SLOOS_CI_LARGE_TIGHTEN","FED_SLOOS_CI_SMALL_TIGHTEN",
              "FED_SLOOS_CI_LARGE_SPREAD","FED_SLOOS_CI_SMALL_SPREAD",
              "FED_SLOOS_CI_LARGE_DEMAND","FED_SLOOS_CI_SMALL_DEMAND")
MONTHS = {m:i+1 for i,m in enumerate(("jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"))}

def number(v, lo, hi):
    v=v.strip()
    if v.lower() in ("","n.a.","na","n/a","--","-","."):
        return None
    x=float(v.replace(",",""))
    if not math.isfinite(x) or not lo <= x <= hi:
        raise ValueError("invalid numeric range")
    return x

def choose_table(raw, pattern, required, width):
    p=Tables()
    p.feed(raw)
    matches=[]
    for t in p.tables:
        rows=[r for r in t if r and re.fullmatch(pattern,r[0])]
        if not rows:
            continue
        header=" ".join(" ".join(r) for r in t[:t.index(rows[0])]).lower()
        if all(x in header for x in required):
            matches.append(rows)
    if len(matches)!=1:
        raise ValueError("missing or ambiguous official table")
    rows=matches[0]
    if any(len(r)!=width for r in rows):
        raise ValueError("unexpected row width")
    return rows

def finish(out):
    if any(not v for v in out.values()):
        raise ValueError("missing series")
    return {k:sorted(v) for k,v in out.items()}

def parse_sloos(raw, cutoff):
    rows=choose_table(raw,r"\d{4}:[1-4]",
      ("tightening standards for c&i loans","increasing spreads","reporting stronger demand for c&i loans","large and medium","small"),7)
    out={k:[] for k in SLOOS_KEYS}
    seen=set()
    for r in rows:
        y,q=map(int,r[0].split(":"))
        d=date(y,3*q-2,1)
        if d>cutoff or d in seen:
            raise ValueError("future/duplicate survey period")
        seen.add(d)
        for k,v in zip(SLOOS_KEYS,r[1:]):
            x=number(v,-100,100)
            if x is not None:
                out[k].append((d.isoformat(),x))
    return finish(out)

def parse_h6(raw, cutoff):
    if "November 24, 2026" not in raw:
        raise ValueError("unexpected release date")
    rows=choose_table(raw,r"[A-Za-z]+\.?\s+\d{4}",
        ("seasonally adjusted","m1","m2","currency in circulation","nonborrowed reserves"),11)
    out={"FED_M2_SA_BILLIONS":[]}
    seen=set()
    for r in rows:
        m,y=r[0].split()
        d=date(int(y),MONTHS[m[:3].lower()],1)
        if d>cutoff or d in seen:
            raise ValueError("future/duplicate money period")
        seen.add(d)
        v=number(r[2],0,1000000)
        if v is not None and v>0:
            out["FED_M2_SA_BILLIONS"].append((d.isoformat(),v))
    return finish(out)

def parse_treasury(raw, cutoff):
    reader=csv.DictReader(io.StringIO(raw.lstrip("\ufeff")))
    if not reader.fieldnames or not {"Date","2 Yr","10 Yr"} <= set(reader.fieldnames):
        raise ValueError("treasury header mismatch")
    out={k:[] for k in ("UST_2Y","UST_10Y","UST_10Y_MINUS_2Y")}
    seen=set()
    for r in reader:
        if None in r or None in r.values():
            raise ValueError("malformed treasury row")
        ds=r["Date"].strip()
        d=None
        for fmt in ("%m/%d/%Y","%m/%d/%y","%Y-%m-%d"):
            try:
                d=datetime.strptime(ds,fmt).date()
                break
            except ValueError:
                continue
        if d is None:
            raise ValueError("unsupported treasury date format")
        if not 1990 <= d.year <= 2024:
            raise ValueError("treasury archive date outside stated range")
        if d>cutoff or d in seen:
            raise ValueError("future/duplicate rate date")
        seen.add(d)
        try:
            a,b=number(r["2 Yr"],-20,100),number(r["10 Yr"],-20,100)
        except ValueError:
            raise ValueError("invalid treasury rate field") from None
        if a is not None: out["UST_2Y"].append((d.isoformat(),a))
        if b is not None: out["UST_10Y"].append((d.isoformat(),b))
        if a is not None and b is not None:
            out["UST_10Y_MINUS_2Y"].append((d.isoformat(),round(b-a,6)))
    return finish(out)

PARSERS={"FED_SLOOS_202610":parse_sloos,"FED_H6_20261124":parse_h6,"TREASURY_YIELD_ARCHIVE":parse_treasury}

def fetch(url):
    if url not in SOURCES.values(): raise ValueError("unapproved endpoint")
    req=urllib.request.Request(url,headers={"User-Agent":"INVESTLAB research preview/1.0"})
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=25) as r:
        data=r.read(4_000_001)
        if len(data)>4_000_000: raise ValueError("source too large")
        return data.decode("utf-8-sig")

def snapshot(source, values, retrieved_at):
    """Separate versioned envelope; publication date refers to document, not each historical row."""
    dt=datetime.fromisoformat(retrieved_at)
    if dt.tzinfo is None: raise ValueError("timezone required")
    release=RELEASES[source]
    if release and date.fromisoformat(release)>dt.date(): raise ValueError("future release")
    obj={"format":"INVESTLAB_DIRECT_OBSERVATIONS_V1","source":source,"url":SOURCES[source],
         "retrieved_at":retrieved_at,"document_release_date":release,"first_available_at":None,
         "observations":values,"actual_alerts_enabled":False,"backtest_eligible":False}
    return dict(obj,content_hash=digest(obj))

def verify_snapshot(obj):
    expected=snapshot(obj["source"],obj["observations"],obj["retrieved_at"])
    if obj!=expected: raise ValueError("snapshot metadata or digest mismatch")
    return True

def collect(policy,download=fetch,now=None):
    now=now or datetime.now(timezone.utc)
    out={}
    for k,url in SOURCES.items():
        if not policy_gate(policy,"auto_collect",[k])["allowed"] or policy["sources"][k].get("url")!=url:
            out[k]={"status":"policy_blocked"}
            continue
        try:
            s=snapshot(k,PARSERS[k](download(url),now.date()),now.isoformat())
            verify_snapshot(s)
            out[k]={"status":"ok","document_release_date":s["document_release_date"],
                    "series":{i:{"count":len(v),"first":v[0][0],"last":v[-1][0]} for i,v in s["observations"].items()}}
        except urllib.error.HTTPError as e: out[k]={"status":"http_error","code":e.code}
        except (OSError,TimeoutError): out[k]={"status":"transport_failure"}
        except (ValueError,KeyError,IndexError,TypeError,AttributeError,OverflowError) as e:
            out[k]={"status":"invalid_source","error_type":type(e).__name__,"reason":str(e)[:100] if type(e) is ValueError and str(e) in ("missing or ambiguous official table","unexpected row width","treasury header mismatch","unexpected release date","missing series","unsupported treasury date format","treasury archive date outside stated range","invalid treasury rate field","malformed treasury row","future/duplicate rate date","source too large") else "validation failed"}
    return {"sources":out,"actual_alerts_enabled":False,"backtest_eligible":False,"database_writes":0}

if __name__=="__main__":
    p=argparse.ArgumentParser()
    p.add_argument("--policy",type=Path,required=True)
    a=p.parse_args()
    report=collect(json.loads(a.policy.read_text()))
    print(json.dumps(report,sort_keys=True))
    if not all(v["status"]=="ok" for v in report["sources"].values()):
        raise SystemExit("coverage incomplete")
