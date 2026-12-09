"""Local aggregate projection. Historical research only."""
import argparse,json
from collections import Counter,defaultdict
from pathlib import Path
from scripts.long_risk_archive import read
from scripts.long_risk_dashboard_summary import build as base
from scripts.long_risk_evidence import REGISTRY
from scripts.long_risk_monitor import SIGNAL_IDS
from scripts.long_risk_dynamics import analyze
from scripts.long_risk_schedule_gate import POLICIES
DOMAINS=sorted({REGISTRY[k][0] for k in SIGNAL_IDS})
STATUSES=("candidate","outside_tail","unknown")
def compare(a,b,keys):
    r=dict(comparable=0,new_candidate=0,exited_candidate=0,new_visibility=0,lost_visibility=0,unknown_both=0)
    for k in keys:
        x,y=a[k]["status"],b[k]["status"]
        if x=="unknown":r["unknown_both" if y=="unknown" else "new_visibility"]+=1
        elif y=="unknown":r["lost_visibility"]+=1
        else:
            r["comparable"]+=1
            if x=="outside_tail" and y=="candidate":r["new_candidate"]+=1
            if x=="candidate" and y=="outside_tail":r["exited_candidate"]+=1
    return r
def build(archive,daily_report,checkpoint,plan,policies):
    summary=base(archive,daily_report,checkpoint,plan,policies)
    dyn=analyze(archive)
    groups=defaultdict(list)
    for k in SIGNAL_IDS:groups[REGISTRY[k][0]].append(k)
    by_day={}
    for e in archive["entries"]:by_day[e["day_kst"]]=e["monitor"]["signals"]
    days=list(by_day);latest=by_day[days[-1]];prior=by_day[days[-2]] if len(days)>1 else None
    domains=[]
    for d in DOMAINS:
        keys=groups[d];families=defaultdict(list)
        for k in keys:families[REGISTRY[k][1]].append(k)
        c=Counter(latest[k]["status"] for k in keys)
        domains.append({"domain":d,"tracked":len(keys),**{k:c[k] for k in STATUSES},
            "candidate_families":sum(any(latest[k]["status"]=="candidate" for k in ks) for ks in families.values()),
            "tracked_families":len(families),
            "repeat_confirmed":sum(latest[k]["status"]=="candidate" and dyn["signals"][k]["repeat_confirmed"] for k in keys),
            "direction_insufficient":sum(dyn["signals"][k]["direction"]=="insufficient" for k in keys),
            "new_worsening_candidate":sum(latest[k]["status"]=="candidate" and dyn["signals"][k]["direction"]=="worsening" and dyn["signals"][k]["latest_transition"]=="new_observation" for k in keys),
            "prior_day_comparison":compare(prior,latest,keys) if prior is not None else None})
    series=[{"day_kst":x["day_kst"],"checks":x["checks"],**{k:x[k] for k in STATUSES}} for x in daily_report["days"][-90:]]
    return {"format":"INVESTLAB_RISK_DOMAIN_DASHBOARD_V1","summary":summary,"domains":domains,
            "daily":series,"history_truncated":len(days)>90,
            "previous_recorded_day":days[-2] if len(days)>1 else None,"latest_recorded_day":days[-1]}
def main():
    p=argparse.ArgumentParser()
    for k in ("archive","daily","checkpoint","output"):p.add_argument("--"+k,type=Path,required=True)
    p.add_argument("--docs",type=Path,default=Path("docs"));a=p.parse_args()
    load=lambda n:read(a.docs/n)
    r=build(read(a.archive),read(a.daily),read(a.checkpoint),load("long-risk-schedule-policy-20261208.json"),{k:load(v) for k,v in POLICIES.items()})
    with a.output.open("x",encoding="utf-8") as f:json.dump(r,f,sort_keys=True)
    print(json.dumps({"domains":len(r["domains"]),"recorded_days":len(r["daily"]),"previous_day_available":r["previous_recorded_day"] is not None,"actual_alerts_enabled":False,"database_writes":0}))
if __name__=="__main__":main()
