"""Pure schedule readiness gate; no collector, secrets, scheduler or storage connection."""
import argparse,json
from pathlib import Path
from scripts.long_risk_quality import policy_gate
POLICIES={"legacy":"long-risk-source-policy-20261208.json","credit":"long-risk-credit-source-policy-20261208.json","liquidity":"long-risk-liquidity-policy-20261208.json"}
CADENCES={"business_day","weekly","monthly","quarterly"}
def nonempty(s):return isinstance(s,str) and bool(s.strip())
def readiness(plan,policies):
    if plan.get("format")!="INVESTLAB_RISK_SCHEDULE_POLICY_V1" or plan.get("mode") not in ("disabled","approved"):
        raise ValueError("schedule policy format")
    storage=plan["storage"]; blockers=[]
    if plan["mode"]!="approved" or not nonempty(plan.get("approval_ref")):blockers.append("schedule_not_approved")
    if (not nonempty(storage.get("primary_ref")) or not nonempty(storage.get("backup_ref")) or
        storage["primary_ref"]==storage["backup_ref"] or storage.get("independent_recovery_verified") is not True or not nonempty(storage.get("checkpoint_ref"))):
        blockers.append("durable_storage_unverified")
    rows={};seen=set()
    for s in plan["sources"]:
        k=s["id"]
        if k in seen or not nonempty(k) or s["policy"] not in POLICIES or s["cadence"] not in CADENCES:raise ValueError("invalid schedule source")
        seen.add(k);p=policies[s["policy"]];reasons=[]
        for op in ("auto_collect","durable_store"):
            if not policy_gate(p,op,[k])["allowed"]:reasons.append(op+"_blocked")
        if s.get("schedule_approved") is not True or not nonempty(s.get("approval_ref")):reasons.append("recurring_access_not_approved")
        if s.get("release_calendar_verified") is not True:reasons.append("release_calendar_unverified")
        # Dated snapshots cannot be treated as a recurring endpoint by approval alone.
        if s.get("endpoint_strategy") not in ("verified_current_endpoint","verified_release_discovery"):reasons.append("recurring_endpoint_unverified")
        rows[k]={"cadence":s["cadence"],"blockers":reasons,"ready":not reasons and not blockers}
    if not rows:raise ValueError("empty schedule")
    return {"format":"INVESTLAB_RISK_SCHEDULE_READINESS_V1","global_blockers":blockers,"sources":rows,
            "ready_count":sum(r["ready"] for r in rows.values()),"all_ready":all(r["ready"] for r in rows.values()),
            "network_requests":0,"database_writes":0,"actual_alerts_enabled":False}
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--docs",type=Path,default=Path("docs"));a=p.parse_args()
    load=lambda name:json.loads((a.docs/name).read_text())
    r=readiness(load("long-risk-schedule-policy-20261208.json"),{k:load(v) for k,v in POLICIES.items()})
    print(json.dumps(r,sort_keys=True))
