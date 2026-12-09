"""Latest-vintage M2 transformation and before/after methodology comparison, research only."""
import argparse,json,hashlib,urllib.request,urllib.error
from datetime import date,datetime,timezone
from pathlib import Path
from scripts.long_risk_direct_sources import NoRedirect
from scripts.long_risk_quality import policy_gate
from scripts.long_risk_m2_history import SOURCE,URL,parse,fetch
from scripts.long_risk_vintages import parse_m2
from scripts.long_risk_normalized import normalize,validate,M2_KEY,period_reference
from scripts.long_risk_comparison import shift_month,MINIMUM,STALE
from scripts.long_risk_archive import stamp
RELEASES={"FED_H6_20260623":"2026-06-23","FED_H6_20260728":"2026-07-28"}
ROUTES={SOURCE:URL,**{k:"https://www.federalreserve.gov/releases/h6/"+d.replace("-","")+"/" for k,d in RELEASES.items()}}
def yoy(rows):
    values={}
    for ds,v in rows:
        d=date.fromisoformat(ds)
        if d.day!=1 or d in values or type(v) not in (int,float) or not 0<v<=1000000:raise ValueError("invalid M2 month")
        values[d]=v
    return {d.isoformat():100*(v/values[shift_month(d,-12)]-1) for d,v in sorted(values.items()) if shift_month(d,-12) in values}
def current_growth(obj):
    validate(obj)
    if obj["source"]!=SOURCE:raise ValueError("M2 snapshot required")
    if stamp(obj["retrieved_at"]).date()<date(2026,7,28):raise ValueError("post-change retrieval required")
    rows=obj["series"][M2_KEY]["rows"];g=yoy(rows)
    last=rows[-1][0];d=date.fromisoformat(last)
    prior=[v for ds,v in g.items() if shift_month(d,-60)<=date.fromisoformat(ds)<d]
    age=(stamp(obj["retrieved_at"]).date()-period_reference(d,"month_label")[0]).days
    reason="missing_exact_year_ago" if last not in g else "insufficient_baseline" if len(prior)<MINIMUM["monthly"] else "period_reference_age_exceeded" if age>STALE["monthly"] else None
    return {"level_months":len(rows),"growth_months":len(g),"first_growth_month":next(iter(g),None),"last_growth_month":next(reversed(g),None),"latest_month":last,"baseline_count":len(prior),"eligible_for_descriptive_research":reason is None,"reason":reason,"same_snapshot_only":True,"backtest_eligible":False}
def compare(a,b):
    common=a.keys()&b.keys()
    if not common:raise ValueError("no overlap")
    ga=yoy(sorted(a.items()));gb=yoy(sorted(b.items()));gc=ga.keys()&gb.keys()
    return {"common_level_months":len(common),"changed_level_months":sum(a[d]!=b[d] for d in common),"common_yoy_months":len(gc),"changed_yoy_months":sum(abs(ga[d]-gb[d])>1e-9 for d in gc),"new_months":len(b.keys()-a.keys()),"no_longer_listed":len(a.keys()-b.keys()),"methodology_and_other_revisions_not_separated":True}
def download(k):
    if k==SOURCE:return fetch()
    if k not in RELEASES:raise ValueError("unapproved route")
    req=urllib.request.Request(ROUTES[k],headers={"User-Agent":"INVESTLAB research preview/1.0"})
    with urllib.request.build_opener(NoRedirect()).open(req,timeout=25) as r:
        raw=r.read(2_000_001)
        if len(raw)>2_000_000:raise ValueError("too large")
        return raw.decode("utf-8-sig")
def collect(policy,loader=download,now=None):
    now=now or datetime.now(timezone.utc)
    if now.tzinfo is None:raise ValueError("timezone required")
    outcomes={};releases={};growth=None
    for k,u in ROUTES.items():
        if not policy_gate(policy,"auto_collect",[k])["allowed"] or policy["sources"][k].get("url")!=u:
            outcomes[k]="policy_blocked";continue
        try:
            raw=loader(k)
            if k==SOURCE:
                rows,_=parse(raw,now.date())
                obj=normalize(SOURCE,{M2_KEY:rows},now.isoformat(),hashlib.sha256(raw.encode()).hexdigest())
                growth=current_growth(obj)
            else:releases[k]=parse_m2(raw,RELEASES[k],now.date())
            outcomes[k]="ok"
        except urllib.error.HTTPError:outcomes[k]="http_error"
        except OSError:outcomes[k]="transport_error"
        except (ValueError,TypeError,KeyError,IndexError,OverflowError,UnicodeError):outcomes[k]="invalid_source"
    comp=compare(releases["FED_H6_20260623"],releases["FED_H6_20260728"]) if len(releases)==2 else None
    return {"format":"INVESTLAB_M2_METHODOLOGY_RESEARCH_V1","sources":outcomes,"latest_vintage_growth":growth,"dated_comparison":comp,"legacy_replacement_approved":False,"first_available_verified":False,"actual_alerts_enabled":False,"database_writes":0,"backtest_eligible":False}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--policy",type=Path,required=True);a=p.parse_args()
    r=collect(json.loads(a.policy.read_text()));print(json.dumps(r,sort_keys=True))
    if not all(x=="ok" for x in r["sources"].values()):raise SystemExit("methodology comparison incomplete")
