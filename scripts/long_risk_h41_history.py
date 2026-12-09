"""Bounded H.4.1 historical package candidate. Metadata only in logs; no storage."""
import argparse,csv,io,json,re,urllib.request,urllib.error
from datetime import date,datetime,timezone
from decimal import Decimal,InvalidOperation
from pathlib import Path
from scripts.long_risk_quality import policy_gate
from scripts.long_risk_direct_sources import NoRedirect

SOURCE="FED_H41_DDP_CANDIDATE"
URL="https://www.federalreserve.gov/datadownload/Output.aspx?filetype=csv&label=include&layout=seriescolumn&rel=H41&series=3ab1b33ad80c27bc5cc4f8122b7a6440"
SERIES="H41/H41/RESPPMA_N.WW"
DESCRIPTION="assets: total assets: total assets (less eliminations from consolidation): wednesday level"
FIRST=date(2002,12,18)
LIMIT=16_000_000
def parse(raw,cutoff):
    rows=list(csv.reader(io.StringIO(raw.lstrip("\ufeff"))))
    labels=[r[0].strip().rstrip(":").lower() if r else "" for r in rows[:6]]
    if labels!=["series description","unit","multiplier","currency","unique identifier","time period"]:
        raise ValueError("metadata layout")
    width=len(rows[4])
    if any(len(r)!=width for r in rows[:6]):raise ValueError("metadata width")
    idx=[i for i,x in enumerate(rows[4]) if x.strip()==SERIES]
    if len(idx)!=1 or idx[0]==0:raise ValueError("series identity")
    i=idx[0]
    if (rows[0][i].strip().lower()!=DESCRIPTION or rows[1][i].strip().lower()!="currency"
        or rows[2][i].strip().lower() not in ("1000000","1e+06","1e+6") or rows[3][i].strip().upper()!="USD"):
        raise ValueError("unit or definition mismatch")
    seen=set();values={};missing=0
    for r in rows[6:]:
        if not r or not any(x.strip() for x in r):continue
        if len(r)!=width:raise ValueError("row width")
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}",r[0].strip()):raise ValueError("date format")
        d=date.fromisoformat(r[0].strip())
        if d in seen or d>cutoff:raise ValueError("duplicate or future date")
        seen.add(d)
        token=r[i].strip()
        if token in ("","ND","NA","N/A","."):
            if d>=FIRST:missing+=1
            continue
        if d<FIRST or d.weekday()!=2:raise ValueError("unexpected observation period")
        try:v=Decimal(token)
        except InvalidOperation:raise ValueError("invalid numeric value") from None
        if not v.is_finite() or not 0<v<=100_000_000:raise ValueError("invalid numeric value")
        values[d]=v
    if not values:raise ValueError("no observations")
    a,b=min(values),max(values)
    gaps=(b-a).days//7+1-len(values)
    # Recent as-of check is not proof of original publication or completeness outside the series.
    full=a==FIRST and gaps==0 and missing==0 and 0<=(cutoff-b).days<=14
    return {"series":SERIES,"unit":"USD millions","count":len(values),"first":a.isoformat(),
            "last":b.isoformat(),"internal_missing_weeks":gaps,"missing_cells":missing,
            "full_history_candidate":full,"latest_period_age_days":(cutoff-b).days}
def fetch():
    req=urllib.request.Request(URL,headers={"User-Agent":"INVESTLAB research preview/1.0"})
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=35) as r:
        raw=r.read(LIMIT+1)
        if len(raw)>LIMIT:raise ValueError("response too large")
        return raw.decode("utf-8-sig")
def collect(policy,download=fetch,now=None):
    now=now or datetime.now(timezone.utc)
    if now.tzinfo is None:raise ValueError("timezone required")
    base={"source":SOURCE,"actual_alerts_enabled":False,"database_writes":0,
          "durable_store":False,"first_available_verified":False,"backtest_eligible":False}
    if not policy_gate(policy,"auto_collect",[SOURCE])["allowed"] or policy["sources"][SOURCE].get("url")!=URL:
        return dict(base,status="policy_blocked")
    try:
        coverage=parse(download(),now.date())
        return dict(base,status="ok" if coverage["full_history_candidate"] else "incomplete_history",coverage=coverage)
    except urllib.error.HTTPError as e:return dict(base,status="http_error",code=e.code)
    except OSError:return dict(base,status="transport_failure")
    except (ValueError,TypeError,KeyError,IndexError,UnicodeError,csv.Error):return dict(base,status="invalid_source")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--policy",type=Path,required=True);a=p.parse_args()
    result=collect(json.loads(a.policy.read_text()))
    print(json.dumps(result,sort_keys=True))
    if result["status"]!="ok":raise SystemExit("official H41 candidate incomplete")
