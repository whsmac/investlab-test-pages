"""Local aggregate-only projection; never publishes or embeds source measurements."""
import argparse,json
from collections import Counter
from pathlib import Path
from scripts.long_risk_archive import read,validate,daily,stamp
from scripts.verify_long_risk_checkpoint import verify
from scripts.long_risk_dynamics import analyze
from scripts.long_risk_schedule_gate import readiness,POLICIES
def build(archive,daily_report,checkpoint,plan,policies):
    verify(archive,daily_report,checkpoint)
    latest=archive["entries"][-1]["monitor"]
    dyn=analyze(archive);gate=readiness(plan,policies)
    counts=Counter(s["status"] for s in latest["signals"].values())
    return {"format":"INVESTLAB_RISK_DASHBOARD_V1","mode":"historical_research","checked_at":latest["checked_at"],
        "archive_checks":len(archive["entries"]),"archive_days":len(daily_report["days"]),
        "tracked":len(latest["signals"]),"candidate":counts["candidate"],"outside_tail":counts["outside_tail"],"unknown":counts["unknown"],
        "repeat_confirmed":sum(s["repeat_confirmed"] for s in dyn["signals"].values()),
        "direction_insufficient":sum(s["direction"]=="insufficient" for s in dyn["signals"].values()),
        "candidate_domains":len(dyn["candidate_domains"]),"worsening_domains":len(dyn["worsening_candidate_domains"]),
        "schedule_ready":gate["ready_count"],"schedule_total":len(gate["sources"]),
        "storage_verified": "durable_storage_unverified" not in gate["global_blockers"],
        "actual_alerts_enabled":False,"backtest_eligible":False,"database_writes":0}
def main():
    p=argparse.ArgumentParser();p.add_argument("--archive",type=Path,required=True);p.add_argument("--daily",type=Path,required=True);p.add_argument("--checkpoint",type=Path,required=True);p.add_argument("--docs",type=Path,default=Path("docs"));p.add_argument("--output",type=Path,required=True)
    a=p.parse_args();load=lambda name:read(a.docs/name)
    r=build(read(a.archive),read(a.daily),read(a.checkpoint),load("long-risk-schedule-policy-20261208.json"),{k:load(v) for k,v in POLICIES.items()})
    # Caller must keep output local; no upload or public publish. Exclusive output prevents accidental overwrite.
    with a.output.open("x",encoding="utf-8") as f:json.dump(r,f,sort_keys=True)
    print(json.dumps({"summary_generated":True,"tracked":r["tracked"],"archive_checks":r["archive_checks"],"actual_alerts_enabled":False,"database_writes":0}))
if __name__=="__main__":main()
