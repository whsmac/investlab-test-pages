"""Compare official M2 versions without replacing old records or assuming vintage availability."""
import argparse,json,urllib.error
from datetime import datetime,timezone,date
from decimal import Decimal,ROUND_HALF_UP
from pathlib import Path
from scripts.long_risk_m2_history import SOURCE,URL,parse,fetch
from scripts.long_risk_vintages import SOURCES,parse_m2,fetch as fetch_release,compare_vintages
from scripts.long_risk_quality import policy_gate
ROUTES={SOURCE:URL,**{k:SOURCES[k] for k in ("FED_H6_20261027","FED_H6_20261124")}}
RELEASES={"FED_H6_20261027":"2026-10-27","FED_H6_20261124":"2026-11-24"}
def compare_history(history,release):
    if not history or not release:raise ValueError("empty series")
    common=history.keys()&release.keys()
    if not common:raise ValueError("no overlap")
    rounded=lambda x:Decimal(str(x)).quantize(Decimal("0.1"),rounding=ROUND_HALF_UP)
    equal=sum(Decimal(str(history[d]))==Decimal(str(release[d])) for d in common)
    equal_display=sum(rounded(history[d])==rounded(release[d]) for d in common)
    return {"overlap":len(common),"exact_equal":equal,"equal_at_0_1_billion":equal_display,
            "different_at_0_1_billion":len(common)-equal_display,"release_only":len(release.keys()-history.keys()),
            "first_common":min(common),"last_common":max(common),"note":"Difference is not proof of a revision; compare release and retrieval dates, definitions and rounding."}
def collect(policy,download=None,now=None):
    now=now or datetime.now(timezone.utc)
    if now.tzinfo is None:raise ValueError("timezone required")
    download=download or (lambda k,u:fetch() if k==SOURCE else fetch_release(u))
    data={};out={}
    for k,u in ROUTES.items():
        if not policy_gate(policy,"auto_collect",[k])["allowed"] or policy["sources"][k].get("url")!=u:
            out[k]="policy_blocked";continue
        try:
            raw=download(k,u)
            data[k]=dict(parse(raw,now.date())[0]) if k==SOURCE else parse_m2(raw,RELEASES[k],now.date())
            out[k]="ok"
        except urllib.error.HTTPError:out[k]="http_error"
        except OSError:out[k]="transport_error"
        except (ValueError,KeyError,TypeError,IndexError,UnicodeError):out[k]="invalid_source"
    result={}
    if SOURCE in data:
        for k in RELEASES:
            if k in data:result[k]=compare_history(data[SOURCE],data[k])
    vintage=compare_vintages(data["FED_H6_20261027"],data["FED_H6_20261124"]) if all(k in data for k in RELEASES) else None
    if vintage:vintage.pop("revised_periods",None)
    return {"sources":out,"history_comparisons":result,"dated_release_comparison":vintage,"retrieved_at":now.isoformat(),
            "actual_alerts_enabled":False,"backtest_eligible":False,"database_writes":0,"first_available_verified":False}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--policy",type=Path,required=True);a=p.parse_args()
    r=collect(json.loads(a.policy.read_text()));print(json.dumps(r,sort_keys=True))
    if not all(x=="ok" for x in r["sources"].values()) or any(x["release_only"] for x in r["history_comparisons"].values()):raise SystemExit("comparison incomplete")
