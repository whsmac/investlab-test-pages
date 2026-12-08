"""One-time official H6 package probe. No persistence, no historical availability claim."""
import argparse,csv,io,json,re,urllib.request,urllib.error
from datetime import date,datetime,timezone
from pathlib import Path
from scripts.long_risk_direct_sources import NoRedirect
from scripts.long_risk_quality import policy_gate
from scripts.long_risk_credit_sources import number
SOURCE="FED_H6_DDP_MONTHLY"
URL="https://www.federalreserve.gov/datadownload/Output.aspx?filetype=csv&label=include&layout=seriescolumn&rel=H6&series=798e2796917702a5f8423426ba7e6b42&type=package"
SERIES="H6/H6_M2/M2.M"
def parse(raw,cutoff):
    rows=list(csv.reader(io.StringIO(raw.lstrip("\ufeff"))))
    if len(rows)<7:raise ValueError("missing CSV rows")
    labels=[r[0].strip().rstrip(":").lower() if r else "" for r in rows[:6]]
    if labels[:5]!=["series description","unit","multiplier","currency","unique identifier"] or labels[5]!="time period":raise ValueError("metadata layout")
    width=len(rows[4])
    if any(len(r)!=width for r in rows[:6]):raise ValueError("metadata width")
    ids=[i for i,x in enumerate(rows[4]) if x.strip()==SERIES]
    if len(ids)!=1:raise ValueError("series identity")
    i=ids[0]
    if rows[0][i].strip().lower()!="m2; seasonally adjusted" or rows[1][i].strip().lower()!="currency" or rows[2][i].strip() not in ("1000000000","1e+09","1E+09") or rows[3][i].strip().upper()!="USD":raise ValueError("unit or definition mismatch")
    out=[];seen=set();missing=0
    for r in rows[6:]:
        if not r or all(not x.strip() for x in r):continue
        if len(r)!=width:raise ValueError("row width")
        ds=r[0].strip()
        if not re.fullmatch(r"\d{4}-\d{2}",ds):raise ValueError("monthly period format")
        d=date.fromisoformat(ds+"-01")
        if d>cutoff or d in seen:raise ValueError("future or duplicate month")
        seen.add(d)
        v=number(r[i],0,1000000)
        if v is None:missing+=1;continue
        if v<=0:raise ValueError("nonpositive M2")
        out.append([d.isoformat(),v])
    out.sort()
    if not out or out[0][0]!="1959-01-01":raise ValueError("historical start mismatch")
    def ordinal(s):
        d=date.fromisoformat(s);return d.year*12+d.month
    gaps=ordinal(out[-1][0])-ordinal(out[0][0])+1-len(out)
    return out,{"count":len(out),"first":out[0][0],"last":out[-1][0],"missing_cells":missing,"internal_missing_months":gaps}
def fetch():
    req=urllib.request.Request(URL,headers={"User-Agent":"INVESTLAB research preview/1.0"})
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=25) as r:
        data=r.read(2000001)
        if len(data)>2000000:raise ValueError("response too large")
        return data.decode("utf-8-sig")
def collect(policy,download=fetch,now=None):
    now=now or datetime.now(timezone.utc)
    base={"source":SOURCE,"actual_alerts_enabled":False,"database_writes":0,"backtest_eligible":False,"first_available_verified":False}
    if not policy_gate(policy,"auto_collect",[SOURCE])["allowed"] or policy["sources"][SOURCE].get("url")!=URL:return dict(base,status="policy_blocked")
    try:
        _,meta=parse(download(),now.date())
        return dict(base,status="ok",coverage=meta)
    except urllib.error.HTTPError as e:return dict(base,status="http_error",code=e.code)
    except OSError:return dict(base,status="transport_failure")
    except (ValueError,TypeError,KeyError,IndexError,UnicodeError) as e:return dict(base,status="invalid_source",reason=str(e) if str(e) in ("metadata layout","metadata width","series identity","unit or definition mismatch","row width","monthly period format","future or duplicate month","nonpositive M2","historical start mismatch","response too large","missing CSV rows") else "validation failed")
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--policy",type=Path,required=True);a=p.parse_args()
    r=collect(json.loads(a.policy.read_text()));print(json.dumps(r,sort_keys=True))
    if r["status"]!="ok":raise SystemExit("official package probe incomplete")
